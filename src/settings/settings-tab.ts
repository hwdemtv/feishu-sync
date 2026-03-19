/**
 * Settings Tab
 */

import { App, PluginSettingTab, Setting } from 'obsidian';
import type FeishuSyncPlugin from '../main';
import { LicenseSection } from './sections/license-section';
import { GeneralSection } from './sections/general-section';
import { t } from '../i18n/helpers';

export class FeishuSyncSettingTab extends PluginSettingTab {
  plugin: FeishuSyncPlugin;

  constructor(app: App, plugin: FeishuSyncPlugin) {
    super(app, plugin);
    this.plugin = plugin;
  }

  display(): void {
    const { containerEl } = this;
    containerEl.empty();

    // Header
    containerEl.createEl('h2', { text: t('SETTINGS_TITLE') });

    // General settings
    new GeneralSection(this.plugin, containerEl).render();

    // License settings
    new LicenseSection(this.plugin, containerEl).render();

    // Footer
    const footer = containerEl.createDiv({ cls: 'feishu-sync-settings-footer' });
    footer.innerHTML = `
      <p>Feishu Sync v${this.plugin.manifest.version}</p>
      <p>
        <a href="https://github.com/hwdemtv/feishu-sync">GitHub</a> |
        <a href="https://github.com/hwdemtv/feishu-sync/issues">Report Issue</a>
      </p>
    `;
  }
}
