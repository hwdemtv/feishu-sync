/**
 * Feishu Sync Plugin for Obsidian
 *
 * Sync Feishu documents to Obsidian vault
 *
 * @author hwdemtv
 * @version 0.1.0
 */

import {
  Plugin,
  Notice,
  WorkspaceLeaf,
  addIcon,
  Platform,
} from 'obsidian';
import {
  FeishuSyncSettings,
  DEFAULT_SETTINGS,
} from './types/plugin-types';
import { AuthService } from './services/auth-service';
import { FeishuClient } from './api/feishu-client';
import { FeishuSidebarView, VIEW_TYPE_FEISHU_SIDEBAR } from './views/feishu-sidebar-view';
import { FeishuSyncSettingTab } from './settings/settings-tab';
import { FEISHU_ICON } from './icons';
import { t } from './i18n/helpers';
import { OAuthService } from './services/oauth-service';

export default class FeishuSyncPlugin extends Plugin {
  settings!: FeishuSyncSettings;
  authService!: AuthService;
  feishuClient: FeishuClient;
  oauthService!: OAuthService;

  async onload() {
    // Load settings
    await this.loadSettings();

    // Initialize services
    this.authService = new AuthService(this);
    this.oauthService = new OAuthService(this);
    this.feishuClient = FeishuClient.getInstance();

    // Initialize credential if exists
    if (this.settings.activeCredential) {
      const cred = this.settings.credentials.find(c => c.id === this.settings.activeCredential);
      if (cred) {
        this.feishuClient.setCredential(cred);
      }
    }

    // Register custom icon
    addIcon('feishu-icon', FEISHU_ICON);

    // Register sidebar view
    this.registerView(
      VIEW_TYPE_FEISHU_SIDEBAR,
      (leaf) => new FeishuSidebarView(leaf, this)
    );

    // Add ribbon icon
    if (this.settings.showRibbonIcon) {
      this.addRibbonIcon('feishu-icon', t('SIDEBAR_TITLE'), () => {
        this.activateSidebarView();
      });
    }

    // Add settings tab
    this.addSettingTab(new FeishuSyncSettingTab(this.app, this));

    // Add commands
    this.addCommands();

    // Silent verify on startup
    this.app.workspace.onLayoutReady(() => {
      this.silentVerifyOnStartup();
    });
  }

  /**
   * Add plugin commands
   */
  private addCommands() {
    // Open sidebar
    this.addCommand({
      id: 'open-feishu-sidebar',
      name: t('COMMAND_OPEN_SIDEBAR'),
      callback: () => {
        this.activateSidebarView();
      },
    });

    // Import from clipboard URL
    this.addCommand({
      id: 'import-from-clipboard',
      name: t('COMMAND_IMPORT_CLIPBOARD'),
      callback: async () => {
        const url = await navigator.clipboard.readText();
        if (url && this.isFeishuUrl(url)) {
          this.importFromUrl(url);
        } else {
          new Notice(t('NOTICE_INVALID_CLIPBOARD'));
        }
      },
    });

    // Sync current document
    this.addCommand({
      id: 'sync-current-document',
      name: t('COMMAND_SYNC_CURRENT'),
      checkCallback: (checking) => {
        const file = this.app.workspace.getActiveFile();
        if (file) {
          if (!checking) {
            this.syncCurrentDocument(file.path);
          }
          return true;
        }
        return false;
      },
    });
  }

  /**
   * Silent verify on startup
   */
  private async silentVerifyOnStartup() {
    if (this.settings.licenseKey && this.settings.licenseToken) {
      const valid = await this.authService.silentVerify();
      if (!valid) {
        new Notice(t('NOTICE_AUTH_EXPIRED'));
      } else {
        this.authService.checkExpirationReminder();
      }
    }
  }

  /**
   * Check if URL is Feishu URL
   */
  private isFeishuUrl(url: string): boolean {
    return url.includes('feishu.cn') || url.includes('larksuite.com');
  }

  /**
   * Import document from URL
   */
  private async importFromUrl(url: string) {
    // This will be handled by the sidebar view
    await this.activateSidebarView();
    // Emit event for sidebar to handle
    this.app.workspace.trigger('feishu-sync:import-url', url);
  }

  /**
   * Sync current document
   */
  private async syncCurrentDocument(filePath: string) {
    // Check if document has feishu metadata
    const file = this.app.vault.getAbstractFileByPath(filePath);
    if (!file) return;

    // TODO: Implement sync logic
    new Notice(t('NOTICE_SYNC_COMING_SOON'));
  }

  /**
   * Activate sidebar view
   */
  async activateSidebarView() {
    const { workspace } = this.app;

    let leaf: WorkspaceLeaf | null = null;
    const leaves = workspace.getLeavesOfType(VIEW_TYPE_FEISHU_SIDEBAR);

    if (leaves.length > 0) {
      leaf = leaves[0];
    } else {
      leaf = workspace.getRightLeaf(false);
      if (leaf) {
        await leaf.setViewState({
          type: VIEW_TYPE_FEISHU_SIDEBAR,
          active: true,
        });
      }
    }

    if (leaf) {
      workspace.revealLeaf(leaf);
    }
  }

  /**
   * Check if user has Pro access
   */
  hasProAccess(): boolean {
    return this.authService.isActivated();
  }

  /**
   * Require Pro access for a feature
   */
  requirePro(featureName: string): boolean {
    if (!this.hasProAccess()) {
      new Notice(t('NOTICE_PRO_REQUIRED', { feature: featureName }));
      return false;
    }
    return true;
  }

  /**
   * Load settings
   */
  async loadSettings() {
    this.settings = Object.assign({}, DEFAULT_SETTINGS, await this.loadData());
  }

  /**
   * Save settings
   */
  async saveSettings() {
    await this.saveData(this.settings);
  }

  onunload() {
    // Clean up
    this.app.workspace.detachLeavesOfType(VIEW_TYPE_FEISHU_SIDEBAR);
    FeishuClient.reset();
  }
}
