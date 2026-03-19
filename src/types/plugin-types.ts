/**
 * Feishu Sync Plugin Types
 */

/** 插件设置 */
export interface FeishuSyncSettings {
  // ========== 飞书凭证配置 ==========
  credentials: FeishuCredential[];
  activeCredential: string;

  // ========== 同步配置 ==========
  defaultSyncFolder: string;
  imageFolder: string;
  downloadImages: boolean;
  includeBlockIds: boolean;
  autoSync: boolean;
  syncInterval: number;

  // ========== UI 配置 ==========
  showRibbonIcon: boolean;
  defaultView: 'wiki' | 'recent' | 'search';

  // ========== 高级配置 ==========
  maxConcurrentExports: number;
  retryCount: number;
  timeout: number;

  // ========== 激活码相关 ==========
  licenseKey: string;
  licenseToken?: string;
  licenseProducts?: ProductSubscription[];
  fallbackDeviceId?: string;
}

/** 飞书凭证 */
export interface FeishuCredential {
  id: string;
  name: string;
  appId: string;
  appSecret: string;
  isLark: boolean;
  
  // 方案 B：用户授权相关字段
  userAccessToken?: string;
  userRefreshToken?: string;
  userTokenExpiresAt?: number;
  userRefreshTokenExpiresAt?: number;
  userName?: string;
  userAvatar?: string;
}

/** 产品订阅信息 */
export interface ProductSubscription {
  product_id: string;
  expires_at?: string;
  status: 'active' | 'expired';
}

/** 默认设置 */
export const DEFAULT_SETTINGS: FeishuSyncSettings = {
  credentials: [],
  activeCredential: '',
  defaultSyncFolder: 'Feishu',
  imageFolder: 'Feishu/images',
  downloadImages: true,
  includeBlockIds: false,
  autoSync: false,
  syncInterval: 60,
  showRibbonIcon: true,
  defaultView: 'wiki',
  maxConcurrentExports: 3,
  retryCount: 3,
  timeout: 30000,
  licenseKey: '',
  licenseToken: undefined,
  licenseProducts: [],
  fallbackDeviceId: undefined,
};

/** 导出选项 */
export interface ExportOptions {
  targetFolder: string;
  imageFolder?: string;
  downloadImages: boolean;
  includeBlockIds: boolean;
}

/** 生成唯一 ID */
export function generateId(): string {
  return crypto.randomUUID();
}
