/**
 * License Authentication Service
 *
 * Integrates with hw-license-center for activation code verification
 */

import { Notice } from "obsidian";
import { machineIdSync } from "node-machine-id";
import type FeishuSyncPlugin from "../main";
import type { ProductSubscription } from "../types/plugin-types";

export class AuthService {
  private plugin: FeishuSyncPlugin;
  private deviceId: string;

  /** Multi-domain fallback for disaster recovery */
  private readonly AUTH_API_URLS = [
    "https://km.hwdemtv.com/api/v1/auth",
    "https://kami.hwdemtv.com/api/v1/auth",
    "https://hw-license-center.hwdemtv.workers.dev/api/v1/auth",
  ];

  /** Product ID registered in hw-license-center */
  public static readonly PRODUCT_ID = "feishu-sync";

  constructor(plugin: FeishuSyncPlugin) {
    this.plugin = plugin;
    this.deviceId = this.initDeviceId();
  }

  private initDeviceId(): string {
    try {
      return machineIdSync(false);
    } catch (e) {
      console.error("Failed to get device fingerprint, fallback to UUID", e);
      if (!this.plugin.settings.fallbackDeviceId) {
        this.plugin.settings.fallbackDeviceId = crypto.randomUUID();
        this.plugin.saveSettings();
      }
      return this.plugin.settings.fallbackDeviceId!;
    }
  }

  /**
   * Multi-domain fallback request
   */
  private async fetchWithFallback(path: string, options: RequestInit): Promise<Response> {
    let lastError: Error | null = null;

    for (const baseUrl of this.AUTH_API_URLS) {
      try {
        const res = await fetch(`${baseUrl}${path}`, options);
        return res;
      } catch (e) {
        lastError = e as Error;
        console.warn(`Domain ${baseUrl} connection failed, trying next...`);
      }
    }

    throw lastError || new Error("All authentication servers are unreachable");
  }

  /**
   * Get device name for display
   */
  public getDeviceName(): string {
    try {
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      const os = require('os');
      return `${os.hostname()} (${os.platform()})`;
    } catch {
      return "Obsidian Device";
    }
  }

  public getDeviceId(): string {
    return this.deviceId;
  }

  /**
   * Verify license key
   */
  public async verifyLicense(licenseKey: string): Promise<boolean> {
    try {
      const response = await this.fetchWithFallback("/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          license_key: licenseKey,
          device_id: this.deviceId,
          device_name: this.getDeviceName(),
          product_id: AuthService.PRODUCT_ID,
        }),
      });

      const data = await response.json();

      if (data.success && data.token) {
        // Save token and product subscriptions
        this.plugin.settings.licenseToken = data.token;
        this.plugin.settings.licenseKey = licenseKey;
        this.plugin.settings.licenseProducts = data.products || [];
        await this.plugin.saveSettings();

        new Notice(`✅ ${data.msg}`);
        this.checkExpirationReminder();

        return true;
      } else {
        new Notice(`❌ ${data.msg || "Verification failed"}`);
        return false;
      }
    } catch (error) {
      console.error("Auth service request failed:", error);
      new Notice("❌ Cannot connect to verification server, please check network");
      return false;
    }
  }

  /**
   * Check if activated
   */
  public isActivated(): boolean {
    const products = this.plugin.settings.licenseProducts;

    // Compatibility: if no product list, check token only
    if (!products || products.length === 0) {
      return !!this.plugin.settings.licenseToken;
    }

    // Check if this product has valid subscription
    const product = products.find(
      (p: ProductSubscription) => p.product_id === AuthService.PRODUCT_ID
    );

    if (!product) return false;
    return product.status === 'active';
  }

  /**
   * Silent verification (background probe, no auto-bind new device)
   */
  public async silentVerify(): Promise<boolean> {
    if (!this.plugin.settings.licenseKey || !this.plugin.settings.licenseToken) {
      return false;
    }

    try {
      const response = await this.fetchWithFallback("/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          license_key: this.plugin.settings.licenseKey,
          device_id: this.deviceId,
          device_name: this.getDeviceName(),
          product_id: AuthService.PRODUCT_ID,
          mode: "silent",
        }),
      });

      const data = await response.json();

      if (data.success && data.token) {
        // Refresh token
        this.plugin.settings.licenseToken = data.token;
        this.plugin.settings.licenseProducts = data.products || [];
        await this.plugin.saveSettings();
        return true;
      }

      return false;
    } catch (error) {
      console.error("Silent verification failed:", error);
      return false;
    }
  }

  /**
   * Unbind device
   */
  public async unbindDevice(): Promise<boolean> {
    if (!this.plugin.settings.licenseKey) {
      new Notice("No activation info found");
      return false;
    }

    try {
      const response = await this.fetchWithFallback("/unbind", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          license_key: this.plugin.settings.licenseKey,
          device_id: this.deviceId,
        }),
      });

      const data = await response.json();

      if (data.success) {
        // Clear local activation info
        this.plugin.settings.licenseToken = undefined;
        this.plugin.settings.licenseKey = "";
        this.plugin.settings.licenseProducts = [];
        await this.plugin.saveSettings();

        new Notice(`✅ ${data.msg}`);
        return true;
      } else {
        new Notice(`❌ ${data.msg || "Unbind failed"}`);
        return false;
      }
    } catch (error) {
      console.error("Unbind request failed:", error);
      new Notice("❌ Cannot connect to server for unbinding");
      return false;
    }
  }

  /**
   * Check expiration reminder (7 days in advance)
   */
  public checkExpirationReminder() {
    const products = this.plugin.settings.licenseProducts;
    if (!products) return;

    const now = Date.now();
    const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

    for (const p of products) {
      if (p.status === 'active' && p.expires_at) {
        const expireTime = new Date(p.expires_at).getTime();
        const timeLeft = expireTime - now;

        if (timeLeft > 0 && timeLeft <= SEVEN_DAYS_MS) {
          const days = Math.ceil(timeLeft / (1000 * 60 * 60 * 24));
          new Notice(
            `⚠️ Your Feishu Sync subscription will expire in ${days} days, please renew!`,
            10000
          );
        }
      }
    }
  }

  /**
   * Get subscription info
   */
  public getSubscriptionInfo(): {
    isActive: boolean;
    expiresAt?: string;
    productId: string;
  } {
    const products = this.plugin.settings.licenseProducts || [];
    const product = products.find(
      (p: ProductSubscription) => p.product_id === AuthService.PRODUCT_ID
    );

    return {
      isActive: product?.status === 'active',
      expiresAt: product?.expires_at,
      productId: AuthService.PRODUCT_ID,
    };
  }
}
