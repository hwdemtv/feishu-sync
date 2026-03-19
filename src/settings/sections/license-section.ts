/**
 * License Settings Section
 */

import { Notice, Setting } from 'obsidian';
import type FeishuSyncPlugin from '../../main';
import { t } from '../../i18n/helpers';

export class LicenseSection {
  constructor(
    private plugin: FeishuSyncPlugin,
    private container: HTMLElement
  ) {}

  render(): void {
    const frame = this.createCollapsibleFrame(t('SETTINGS_LICENSE_TITLE'), true);

    // Status banner
    const statusBanner = frame.createDiv({ cls: 'feishu-sync-license-status' });
    this.updateStatusBanner(statusBanner);

    // Device info
    new Setting(frame)
      .setName(t('SETTING_DEVICE_NAME'))
      .setDesc(t('SETTING_DEVICE_DESC'))
      .addText(text => {
        text.inputEl.style.width = '280px';
        text.setDisabled(true).setValue(this.plugin.authService.getDeviceId());
      })
      .addButton(btn => {
        btn.setButtonText(t('BUTTON_UNBIND'))
          .setWarning()
          .onClick(async () => {
            const isActive = this.plugin.authService.isActivated();
            if (!isActive) {
              new Notice(t('NOTICE_NOT_BOUND'));
              return;
            }
            const unbinded = await this.plugin.authService.unbindDevice();
            if (unbinded) {
              this.updateStatusBanner(statusBanner);
            }
          });
      });

    // License key input
    let isPasswordVisible = false;
    let realPassword = this.plugin.settings.licenseKey || '';

    new Setting(frame)
      .setName(t('SETTING_LICENSE_KEY_NAME'))
      .setDesc(t('SETTING_LICENSE_KEY_DESC'))
      .addText(text => {
        text.inputEl.addClass('feishu-sync-license-input');
        text.inputEl.type = 'text';

        if (realPassword) {
          text.setValue('•'.repeat(realPassword.length));
        } else {
          text.setPlaceholder(t('PLACEHOLDER_LICENSE_KEY'));
        }

        // Password masking logic
        let maskTimeout: number | null = null;

        text.inputEl.addEventListener('input', (e) => {
          const inputEl = e.target as HTMLInputElement;
          const value = inputEl.value;

          if (isPasswordVisible) {
            realPassword = value;
            this.plugin.settings.licenseKey = realPassword;
            return;
          }

          let newRealPassword = '';
          let newDisplayedValue = '';
          let realIndex = 0;

          for (let i = 0; i < value.length; i++) {
            const char = value[i];
            if (char === '•') {
              if (realIndex < realPassword.length) {
                newRealPassword += realPassword[realIndex];
                newDisplayedValue += '•';
                realIndex++;
              }
            } else {
              newRealPassword += char;
              newDisplayedValue += char;
            }
          }

          realPassword = newRealPassword;
          this.plugin.settings.licenseKey = realPassword;
          inputEl.value = newDisplayedValue;

          if (maskTimeout) window.clearTimeout(maskTimeout);
          maskTimeout = window.setTimeout(() => {
            if (!isPasswordVisible) {
              inputEl.value = '•'.repeat(realPassword.length);
            }
          }, 800);
        });

        // Eye icon for show/hide
        const eyeIcon = document.createElement('span');
        eyeIcon.addClass('feishu-sync-eye-icon');
        eyeIcon.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0"/><circle cx="12" cy="12" r="3"/></svg>`;
        eyeIcon.style.cursor = 'pointer';
        eyeIcon.style.marginLeft = '8px';
        eyeIcon.style.opacity = '0.5';
        eyeIcon.onclick = () => {
          isPasswordVisible = !isPasswordVisible;
          if (isPasswordVisible) {
            text.inputEl.value = realPassword;
            eyeIcon.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10.733 5.076a10.744 10.744 0 0 1 11.205 6.579 1 1 0 0 1 0 .696 10.747 10.747 0 0 1-1.444 2.49"/><path d="M14.084 14.158a3 3 0 0 1-4.242-4.242"/><path d="M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143"/><path d="m2 2 20 20"/></svg>`;
            eyeIcon.style.opacity = '1';
          } else {
            text.inputEl.value = '•'.repeat(realPassword.length);
            eyeIcon.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0"/><circle cx="12" cy="12" r="3"/></svg>`;
            eyeIcon.style.opacity = '0.5';
          }
        };
        text.inputEl.insertAdjacentElement('afterend', eyeIcon);
      })
      .addButton(btn => {
        btn.setButtonText(t('BUTTON_VERIFY'))
          .setCta()
          .onClick(async () => {
            btn.setButtonText(t('BUTTON_VERIFYING'));
            btn.setDisabled(true);

            const key = this.plugin.settings.licenseKey;
            if (!key) {
              new Notice(t('NOTICE_EMPTY_KEY'));
              btn.setButtonText(t('BUTTON_VERIFY')).setDisabled(false);
              return;
            }

            const verified = await this.plugin.authService.verifyLicense(key);
            if (verified) {
              this.updateStatusBanner(statusBanner);
            } else {
              btn.setButtonText(t('BUTTON_VERIFY')).setDisabled(false);
            }
          });
      });

    // Pro benefits
    const benefitsEl = frame.createDiv({ cls: 'feishu-sync-license-benefits' });
    benefitsEl.innerHTML = `
      <div class="feishu-sync-license-benefits-title">${t('PRO_FEATURES_TITLE')}</div>
      <div class="feishu-sync-license-benefits-list">
        📚 <b>${t('PRO_FEATURE_BATCH')}</b>: ${t('PRO_FEATURE_BATCH_DESC') || 'Export entire wiki spaces'}<br>
        📝 <b>${t('PRO_FEATURE_WRITEBACK')}</b>: ${t('PRO_FEATURE_WRITEBACK_DESC') || 'Send content to Feishu from Obsidian'}<br>
        🔄 <b>${t('PRO_FEATURE_INCREMENTAL')}</b>: ${t('PRO_FEATURE_INCREMENTAL_DESC') || 'Only sync changed documents'}<br>
        🖼️ <b>${t('PRO_FEATURE_IMAGES')}</b>: ${t('PRO_FEATURE_IMAGES_DESC') || 'Auto-download Feishu images'}<br>
        🎁 <b>${t('PRO_FEATURE_DEVICES')}</b>: ${t('PRO_FEATURE_DEVICES_DESC') || 'Support up to 3 personal devices'}
      </div>
      <div class="feishu-sync-license-benefits-footer">
        <a href="https://github.com/hwdemtv/feishu-sync#get-license">
          🎫 ${t('LINK_GET_LICENSE')}
        </a>
      </div>
    `;
  }

  private async updateStatusBanner(container: HTMLElement) {
    container.empty();
    container.removeClass('is-pro', 'is-free');

    const isActive = this.plugin.authService.isActivated();
    const info = this.plugin.authService.getSubscriptionInfo();

    if (isActive) {
      container.addClass('is-pro');

      const badge = container.createSpan({ cls: 'feishu-sync-license-badge is-pro' });
      badge.textContent = t('STATUS_PRO_ACTIVATED');

      const infoSpan = container.createSpan({ cls: 'feishu-sync-license-info' });
      if (info.expiresAt) {
        const expDate = new Date(info.expiresAt).toLocaleDateString();
        infoSpan.textContent = t('INFO_VALID_UNTIL', { date: expDate });
      } else {
        infoSpan.textContent = t('INFO_LIFETIME');
      }
    } else {
      container.addClass('is-free');

      const badge = container.createSpan({ cls: 'feishu-sync-license-badge is-free' });
      badge.textContent = t('STATUS_FREE_VERSION');

      const infoSpan = container.createSpan({ cls: 'feishu-sync-license-info' });
      infoSpan.textContent = t('INFO_FREE_LIMIT');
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
