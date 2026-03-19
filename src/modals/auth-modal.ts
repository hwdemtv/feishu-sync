/**
 * Auth Modal
 *
 * Modal for adding Feishu credentials
 */

import { App, Modal, Setting, Notice } from 'obsidian';
import type { FeishuCredential } from '../types/plugin-types';
import { generateId } from '../types/plugin-types';
import { FeishuClient } from '../api/feishu-client';
import { t } from '../i18n/helpers';
import type FeishuSyncPlugin from '../main';

export class AuthModal extends Modal {
  private plugin: FeishuSyncPlugin;
  private onSave: (credential: FeishuCredential) => void;
  private initialCredential?: FeishuCredential;

  private name: string = '';
  private appId: string = '';
  private appSecret: string = '';
  private isLark: boolean = false;

  constructor(app: App, plugin: FeishuSyncPlugin, onSave: (credential: FeishuCredential) => void, initialCredential?: FeishuCredential) {
    super(app);
    this.plugin = plugin;
    this.onSave = onSave;
    this.initialCredential = initialCredential;
    
    if (initialCredential) {
      this.name = initialCredential.name;
      this.appId = initialCredential.appId;
      this.appSecret = initialCredential.appSecret;
      this.isLark = initialCredential.isLark;
    }
  }

  onOpen() {
    const { contentEl } = this;

    contentEl.createEl('h2', { text: this.initialCredential ? t('AUTH_MODAL_TITLE_EDIT') : t('AUTH_MODAL_TITLE') });

    new Setting(contentEl)
      .setName(t('AUTH_NAME_NAME'))
      .setDesc(t('AUTH_NAME_DESC'))
      .addText(text => text
        .setPlaceholder('My Feishu')
        .setValue(this.name)
        .onChange(value => this.name = value));

    new Setting(contentEl)
      .setName(t('AUTH_APP_ID_NAME'))
      .setDesc(t('AUTH_APP_ID_DESC'))
      .addText(text => text
        .setPlaceholder('cli_xxx')
        .setValue(this.appId)
        .onChange(value => this.appId = value));

    new Setting(contentEl)
      .setName(t('AUTH_APP_SECRET_NAME'))
      .setDesc(t('AUTH_APP_SECRET_DESC'))
      .addText(text => text
        .setPlaceholder('••••••••')
        .setValue(this.appSecret)
        .onChange(value => this.appSecret = value));

    new Setting(contentEl)
      .setName(t('AUTH_LARK_NAME'))
      .setDesc(t('AUTH_LARK_DESC'))
      .addToggle(toggle => toggle
        .setValue(this.isLark)
        .onChange(value => this.isLark = value));

    // Guide section
    const guideEl = contentEl.createDiv({ cls: 'auth-guide' });
    guideEl.createEl('h4', { text: t('AUTH_GUIDE_LABEL') });
    const list = guideEl.createEl('ul');
    list.createEl('li', { text: t('AUTH_GUIDE_STEP_1') });
    list.createEl('li', { text: t('AUTH_GUIDE_STEP_2') });
    list.createEl('li', { text: t('AUTH_GUIDE_STEP_3') });
    list.createEl('li', { text: t('AUTH_GUIDE_STEP_4') });

    // Scheme B Section
    if (this.initialCredential) {
      contentEl.createEl('hr');
      const schemeBSection = contentEl.createDiv({ cls: 'auth-scheme-b' });
      schemeBSection.createEl('h4', { text: '方案 B：个人身份绑定' });
      
      const isLinked = !!this.initialCredential.userAccessToken;
      
      new Setting(schemeBSection)
        .setName(t('AUTH_B_BUTTON'))
        .setDesc(isLinked ? t('AUTH_B_STATUS_LINKED', { name: this.initialCredential.userName || 'Unknown' }) : t('AUTH_B_DESC'))
        .addButton(btn => btn
          .setButtonText(isLinked ? '重新绑定' : '去授权')
          .setWarning()
          .onClick(async () => {
            await this.handleOAuth();
          }));

      const tipEl = schemeBSection.createEl('p', { 
        text: '提示：请确保在飞书后台“重定向 URL”中添加了：',
        cls: 'auth-tip'
      });
      tipEl.createEl('code', { text: 'http://127.0.0.1:28131/callback' });
      
      contentEl.createEl('hr');
    }

    new Setting(contentEl)
      .addButton(btn => btn
        .setButtonText(t('AUTH_TEST_BUTTON'))
        .onClick(async () => {
          await this.testConnection();
        }))
      .addButton(btn => btn
        .setButtonText(t('AUTH_SAVE_BUTTON'))
        .setCta()
        .onClick(async () => {
          await this.save();
        }));
  }

  private async testConnection() {
    if (!this.appId || !this.appSecret) {
      new Notice(t('NOTICE_AUTH_MISSING'));
      return;
    }

    const testCredential: FeishuCredential = {
      id: 'test',
      name: 'test',
      appId: this.appId,
      appSecret: this.appSecret,
      isLark: this.isLark,
    };

    const client = FeishuClient.getInstance();
    client.setCredential(testCredential);

    try {
      await client.getTenantToken();
      new Notice(t('NOTICE_AUTH_TEST_SUCCESS'));
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      new Notice(t('NOTICE_AUTH_TEST_FAILED', { error: msg }));
    }
  }

  private async save() {
    if (!this.name || !this.appId || !this.appSecret) {
      new Notice(t('NOTICE_AUTH_FILL_ALL'));
      return;
    }

    const credential: FeishuCredential = {
      id: this.initialCredential ? this.initialCredential.id : generateId(),
      name: this.name,
      appId: this.appId,
      appSecret: this.appSecret,
      isLark: this.isLark,
    };

    this.onSave(credential);
    this.close();
  }

  private async handleOAuth() {
    if (!this.initialCredential) return;
    
    // Ensure current inputs are saved first if they changed
    this.initialCredential.appId = this.appId;
    this.initialCredential.appSecret = this.appSecret;
    this.initialCredential.isLark = this.isLark;
    
    const success = await this.plugin.oauthService.startAuth(this.initialCredential);
    if (success) {
      new Notice('用户授权成功！');
      // Important: trigger onSave to sync state back to sidebar/client
      this.onSave(this.initialCredential);
      this.close();
    }
  }

  onClose() {
    const { contentEl } = this;
    contentEl.empty();
  }
}
