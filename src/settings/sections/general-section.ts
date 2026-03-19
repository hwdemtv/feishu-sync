/**
 * General Settings Section
 */

import { Setting } from 'obsidian';
import type FeishuSyncPlugin from '../../main';
import { FolderSuggest } from '../../utils/folder-suggest';
import { t } from '../../i18n/helpers';

export class GeneralSection {
  constructor(
    private plugin: FeishuSyncPlugin,
    private container: HTMLElement
  ) {}

  render(): void {
    const frame = this.createCollapsibleFrame(t('SETTINGS_GENERAL_TITLE'), true);

    // Default sync folder
    new Setting(frame)
      .setName(t('SETTING_SYNC_FOLDER_NAME'))
      .setDesc(t('SETTING_SYNC_FOLDER_DESC'))
      .addText(text => {
        text
          .setPlaceholder('Feishu')
          .setValue(this.plugin.settings.defaultSyncFolder)
          .onChange(async (value) => {
            this.plugin.settings.defaultSyncFolder = value;
            await this.plugin.saveSettings();
          });
        new FolderSuggest(this.plugin.app, text.inputEl);
      });

    // Image folder
    new Setting(frame)
      .setName(t('SETTING_IMAGE_FOLDER_NAME'))
      .setDesc(t('SETTING_IMAGE_FOLDER_DESC'))
      .addText(text => text
        .setPlaceholder('images')
        .setValue(this.plugin.settings.imageFolder)
        .onChange(async (value) => {
          this.plugin.settings.imageFolder = value;
          await this.plugin.saveSettings();
        }));

    // Download images
    new Setting(frame)
      .setName(t('SETTING_DOWNLOAD_IMAGES_NAME'))
      .setDesc(t('SETTING_DOWNLOAD_IMAGES_DESC'))
      .addToggle(toggle => toggle
        .setValue(this.plugin.settings.downloadImages)
        .onChange(async (value) => {
          this.plugin.settings.downloadImages = value;
          await this.plugin.saveSettings();
        }));

    // Include block IDs
    new Setting(frame)
      .setName(t('SETTING_BLOCK_IDS_NAME'))
      .setDesc(t('SETTING_BLOCK_IDS_DESC'))
      .addToggle(toggle => toggle
        .setValue(this.plugin.settings.includeBlockIds)
        .onChange(async (value) => {
          this.plugin.settings.includeBlockIds = value;
          await this.plugin.saveSettings();
        }));

    // Show ribbon icon
    new Setting(frame)
      .setName(t('SETTING_RIBBON_ICON_NAME'))
      .setDesc(t('SETTING_RIBBON_ICON_DESC'))
      .addToggle(toggle => toggle
        .setValue(this.plugin.settings.showRibbonIcon)
        .onChange(async (value) => {
          this.plugin.settings.showRibbonIcon = value;
          await this.plugin.saveSettings();
        }));

    // Auto sync
    new Setting(frame)
      .setName(t('SETTING_AUTO_SYNC_NAME'))
      .setDesc(t('SETTING_AUTO_SYNC_DESC'))
      .addToggle(toggle => toggle
        .setValue(this.plugin.settings.autoSync)
        .onChange(async (value) => {
          this.plugin.settings.autoSync = value;
          await this.plugin.saveSettings();
        }));

    // Sync interval
    if (this.plugin.settings.autoSync) {
      new Setting(frame)
        .setName(t('SETTING_SYNC_INTERVAL_NAME'))
        .setDesc(t('SETTING_SYNC_INTERVAL_DESC'))
        .addText(text => text
          .setValue(String(this.plugin.settings.syncInterval))
          .onChange(async (value) => {
            const num = parseInt(value);
            if (!isNaN(num) && num > 0) {
              this.plugin.settings.syncInterval = num;
              await this.plugin.saveSettings();
            }
          }));
    }
  }

  private createCollapsibleFrame(title: string, expanded: boolean = false): HTMLElement {
    const wrapper = this.container.createDiv({ cls: 'feishu-sync-settings-section' });

    const header = wrapper.createDiv({ cls: 'feishu-sync-settings-header' });
    header.createEl('span', { text: title });

    const content = wrapper.createDiv({ cls: 'feishu-sync-settings-content' });

    const toggle = () => {
      content.style.display = content.style.display === 'none' ? 'block' : 'none';
    };

    header.onClickEvent(toggle);

    if (!expanded) {
      content.style.display = 'none';
    }

    return content;
  }
}
