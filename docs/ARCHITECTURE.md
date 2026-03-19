# Feishu Sync 插件架构设计文档

## 1. 整体架构

```
┌─────────────────────────────────────────────────────────────────────┐
│                        Feishu Sync Plugin                           │
├─────────────────────────────────────────────────────────────────────┤
│  ┌─────────────┐    ┌─────────────┐    ┌─────────────────────────┐ │
│  │   main.ts   │───▶│  Services   │───▶│        API Layer        │ │
│  │   (入口)    │    │  (业务层)    │    │    (feishu-api/)        │ │
│  └──────┬──────┘    └──────┬──────┘    └────────────┬────────────┘ │
│         │                  │                        │               │
│         ▼                  ▼                        ▼               │
│  ┌─────────────┐    ┌─────────────┐    ┌─────────────────────────┐ │
│  │   Views/    │    │   Utils/    │    │      Types/             │ │
│  │   (UI层)    │    │   (工具层)   │    │    (类型定义)           │ │
│  └─────────────┘    └─────────────┘    └─────────────────────────┘ │
│                                                                      │
│  ┌──────────────────────────────────────────────────────────────┐   │
│  │                    Settings (设置持久化)                      │   │
│  └──────────────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────────────┘
```

## 2. 目录结构

```
feishu-sync/
├── src/
│   ├── main.ts                      # 插件入口
│   ├── icons.ts                     # 自定义图标
│   │
│   ├── api/                         # 飞书 API 层
│   │   ├── feishu-client.ts         # API 客户端 (包含身份自适应逻辑)
│   │   ├── auth.ts                  # 认证管理 (tenant_token)
│   │   ├── docx.ts                  # 文档 API
│   │   ├── ...
│   │
│   ├── services/                    # 业务服务层
│   │   ├── oauth-service.ts         # OAuth2 流程管理 (Scheme B)
│   │   ├── auth-service.ts          # 激活码验证服务
│   │   ├── sync-service.ts          # 同步服务核心
│   │   ├── export-service.ts        # 导出服务
│   │   ├── import-service.ts        # 导入服务 (写回飞书)
│   │   ├── image-service.ts         # 图片下载处理
│   │   └── conflict-service.ts      # 冲突检测与解决
│   │
│   ├── views/                       # UI 视图层
│   │   ├── feishu-sidebar-view.ts   # 侧边栏主视图
│   │   ├── wiki-tree-view.ts        # 知识库树形视图
│   │   ├── doc-list-view.ts         # 文档列表视图
│   │   ├── sync-progress-view.ts    # 同步进度视图
│   │   └── components/              # UI 组件
│   │       ├── folder-picker.ts     # 文件夹选择器
│   │       ├── progress-bar.ts      # 进度条
│   │       ├── status-badge.ts      # 状态徽章
│   │       └── action-buttons.ts    # 操作按钮组
│   │
│   ├── modals/                      # 模态框
│   │   ├── auth-modal.ts            # 认证配置弹窗
│   │   ├── export-options-modal.ts  # 导出选项弹窗
│   │   ├── conflict-modal.ts        # 冲突解决弹窗
│   │   ├── url-import-modal.ts      # URL 导入弹窗
│   │   └── license-prompt-modal.ts  # 激活提示弹窗
│   │
│   ├── settings/                    # 设置
│   │   ├── plugin-settings.ts       # 设置定义与持久化
│   │   ├── settings-tab.ts          # 设置面板
│   │   └── sections/
│   │       ├── general-section.ts   # 通用设置
│   │       ├── license-section.ts   # 激活码设置
│   │       └── sync-section.ts      # 同步设置
│   │
│   ├── utils/                       # 工具函数
│   │   ├── logger.ts                # 日志
│   │   ├── error-handler.ts         # 错误处理
│   │   ├── error-types.ts           # 错误类型
│   │   ├── url-parser.ts            # 飞书 URL 解析
│   │   ├── markdown-converter.ts    # Markdown 转换
│   │   └── frontmatter.ts           # Frontmatter 处理
│   │
│   ├── types/                       # TypeScript 类型
│   │   ├── plugin-types.ts          # 插件类型
│   │   ├── feishu-types.ts          # 飞书数据类型
│   │   └── sync-types.ts            # 同步状态类型
│   │
│   └── lang/                        # 国际化
│       ├── i18n.ts
│       └── locales/
│           ├── zh-cn.json
│           └── en.json
│
├── manifest.json
├── styles.css
├── package.json
├── tsconfig.json
└── esbuild.config.mjs
```

## 3. 核心类型定义

### 3.1 插件设置

```typescript
// src/types/plugin-types.ts

/** 插件设置 */
export interface FeishuSyncSettings {
  // ========== 飞书凭证配置 ==========
  credentials: FeishuCredential[];
  activeCredential: string;          // 当前使用的凭证 ID

  // ========== 同步配置 ==========
  defaultSyncFolder: string;          // 默认同步文件夹
  imageFolder: string;                // 图片保存文件夹
  downloadImages: boolean;            // 是否下载图片
  includeBlockIds: boolean;           // 是否包含 Block ID
  autoSync: boolean;                  // 是否自动同步
  syncInterval: number;               // 同步间隔 (分钟)

  // ========== UI 配置 ==========
  showRibbonIcon: boolean;
  defaultView: 'wiki' | 'recent' | 'search';

  // ========== 高级配置 ==========
  maxConcurrentExports: number;       // 最大并发导出数
  retryCount: number;                 // 失败重试次数
  timeout: number;                    // 请求超时 (毫秒)

  // ========== 激活码相关 ==========
  licenseKey: string;                 // 激活码 (明文)
  licenseToken?: string;              // JWT Token
  licenseProducts?: ProductSubscription[];  // 产品订阅列表
  fallbackDeviceId?: string;          // 备用设备 ID
}

/** 飞书凭证 */
export interface FeishuCredential {
  id: string;
  name: string;
  appId: string;
  appSecret: string;
  isLark: boolean;                    // 是否为海外版 Lark
  
  // Scheme B 字段
  userName?: string;                  // 绑定的用户名
  userAvatar?: string;                // 用户头像 URL
  userAccessToken?: string;           // 用户授权令牌
  userRefreshToken?: string;          // 刷新令牌
  userTokenExpiresAt?: number;        // 过期时间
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
```

### 3.2 飞书数据类型

```typescript
// src/types/feishu-types.ts

/** 飞书文档 Block 类型 */
export type FeishuBlockType =
  | 'page' | 'text' | 'heading1' | 'heading2' | 'heading3'
  | 'bullet' | 'ordered' | 'todo' | 'code' | 'quote'
  | 'table' | 'table_cell' | 'image' | 'file' | 'divider'
  | 'callout' | 'synced_block' | 'iframe';

/** 飞书文档 Block */
export interface FeishuBlock {
  block_id: string;
  block_type: FeishuBlockType;
  parent_id: string;
  children: string[];
  [key: string]: any;
}

/** 文档内容响应 */
export interface DocxContent {
  document: {
    document_id: string;
    title: string;
    revision_id: string;
  };
  blocks: FeishuBlock[];
}

/** 知识库节点 */
export interface WikiNode {
  node_id: string;
  obj_type: 'docx' | 'wiki' | 'sheet' | 'bitable';
  obj_token: string;
  parent_node_id: string;
  title: string;
  children?: WikiNode[];
}

/** 知识库空间 */
export interface WikiSpace {
  space_id: string;
  name: string;
  description: string;
}
```

### 3.3 同步状态类型

```typescript
// src/types/sync-types.ts

/** 同步状态 */
export interface SyncStatus {
  isSyncing: boolean;
  lastSyncTime: number | null;
  totalDocs: number;
  syncedDocs: number;
  failedDocs: number;
  errors: SyncError[];
}

/** 同步任务 */
export interface SyncTask {
  id: string;
  type: 'single' | 'wiki' | 'batch';
  status: 'pending' | 'running' | 'completed' | 'failed' | 'cancelled';
  progress: number;
  total: number;
  current: number;
  startTime: number;
  endTime?: number;
  items: SyncTaskItem[];
}

/** 同步任务项 */
export interface SyncTaskItem {
  docId: string;
  docTitle: string;
  docUrl: string;
  status: 'pending' | 'syncing' | 'completed' | 'failed';
  localPath?: string;
  error?: string;
}

/** 已同步文档记录 */
export interface SyncedDocument {
  docId: string;
  docType: 'docx' | 'wiki' | 'sheet' | 'bitable';
  title: string;
  feishuUrl: string;
  localPath: string;
  lastModified: number;
  lastSynced: number;
  revision: string;
}
```

## 4. 核心服务

### 4.1 飞书 API 客户端

```typescript
// src/api/feishu-client.ts

import { requestUrl, RequestUrlParam, Notice } from 'obsidian';
import { FeishuCredential } from '../types/plugin-types';
import { FeishuAPIError } from '../utils/error-types';

const FEISHU_BASE_URL = 'https://open.feishu.cn/open-apis';
const LARK_BASE_URL = 'https://open.larksuite.com/open-apis';

export class FeishuClient {
  private static instance: FeishuClient;
  private credential: FeishuCredential | null = null;
  private tenantToken: string | null = null;
  private tokenExpiresAt: number = 0;

  private constructor() {}

  static getInstance(): FeishuClient {
    if (!FeishuClient.instance) {
      FeishuClient.instance = new FeishuClient();
    }
    return FeishuClient.instance;
  }

  /** 设置凭证 */
  setCredential(credential: FeishuCredential): void {
    this.credential = credential;
    this.tenantToken = null;
    this.tokenExpiresAt = 0;
  }

  /** 获取 tenant_access_token */
  async getTenantToken(): Promise<string> {
    if (!this.credential) {
      throw new FeishuAPIError('CREDENTIAL_NOT_SET', '未配置飞书凭证');
    }

    // Token 未过期
    if (this.tenantToken && Date.now() < this.tokenExpiresAt) {
      return this.tenantToken;
    }

    const baseUrl = this.credential.isLark ? LARK_BASE_URL : FEISHU_BASE_URL;
    const url = `${baseUrl}/auth/v3/tenant_access_token/internal`;

    const response = await requestUrl({
      url,
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        app_id: this.credential.appId,
        app_secret: this.credential.appSecret,
      }),
    });

    const { tenant_access_token, expire, code, msg } = response.json;

    if (code !== 0) {
      throw new FeishuAPIError(code, msg || '获取 Token 失败');
    }

    this.tenantToken = tenant_access_token;
    this.tokenExpiresAt = Date.now() + (expire - 300) * 1000;

    return this.tenantToken;
  }

  /** 
   * 通用请求方法 (支持身份自适应)
   * 逻辑：优先尝试机器人身份，若遇权限错误则自动切换为用户身份重试
   */
  async request<T>(path: string, method: 'GET' | 'POST' = 'GET', body?: any): Promise<T> {
    const cred = this.credential;
    
    // 1. 尝试机器人模式 (Tenant Mode)
    try {
      const token = await this.getTenantToken();
      return await this.performRawRequest<T>(path, method, body, token);
    } catch (error) {
      // 2. 检查权限错误 (如 131006, 1770032 等)
      if (this.isPermissionError(error) && cred.userAccessToken) {
        // 3. 自动降级为用户模式 (Scheme B)
        const userToken = await this.getOrRefreshUserToken();
        return await this.performRawRequest<T>(path, method, body, userToken);
      }
      throw error;
    }
  }

  // ========== 文档 API ==========

  async getDocument(documentId: string) {
    return this.request<{
      document: { document_id: string; title: string; revision_id: string };
      blocks: any[];
    }>(`/docx/v1/documents/${documentId}/blocks/${documentId}?document_revision_id=-1`);
  }

  async getDocumentBlocks(documentId: string) {
    return this.request<{
      items: any[];
      page_token?: string;
      has_more: boolean;
    }>(`/docx/v1/documents/${documentId}/blocks?document_revision_id=-1&page_size=500`);
  }

  // ========== 知识库 API ==========

  async getWikiSpaces() {
    return this.request<{
      items: { space_id: string; name: string; description: string }[];
      has_more: boolean;
    }>('/wiki/v2/spaces?page_size=20');
  }

  async getWikiNodes(spaceId: string, parentNodeId?: string) {
    const path = parentNodeId
      ? `/wiki/v2/spaces/${spaceId}/nodes?parent_node_id=${parentNodeId}&page_size=50`
      : `/wiki/v2/spaces/${spaceId}/nodes?page_size=50`;
    return this.request<{ items: any[]; has_more: boolean }>(path);
  }

  async getWikiNode(nodeId: string) {
    return this.request<{ node: any }>(`/wiki/v2/spaces/get_node?node_id=${nodeId}`);
  }
}
```

### 4.2 认证服务 (激活码)

```typescript
// src/services/auth-service.ts

import { Notice } from "obsidian";
import { machineIdSync } from "node-machine-id";
import FeishuSyncPlugin from "../main";
import { ProductSubscription } from "../types/plugin-types";

export class AuthService {
  private plugin: FeishuSyncPlugin;
  private deviceId: string;

  private readonly AUTH_API_URLS = [
    "https://km.hwdemtv.com/api/v1/auth",
    "https://kami.hwdemtv.com/api/v1/auth",
    "https://hw-license-center.hwdemtv.workers.dev/api/v1/auth",
  ];

  public static readonly PRODUCT_ID = "feishu-sync";

  constructor(plugin: FeishuSyncPlugin) {
    this.plugin = plugin;
    this.deviceId = this.initDeviceId();
  }

  private initDeviceId(): string {
    try {
      return machineIdSync(false);
    } catch (e) {
      if (!this.plugin.settings.fallbackDeviceId) {
        this.plugin.settings.fallbackDeviceId = crypto.randomUUID();
        this.plugin.saveSettings();
      }
      return this.plugin.settings.fallbackDeviceId!;
    }
  }

  private async fetchWithFallback(path: string, options: RequestInit): Promise<Response> {
    let lastError: Error | null = null;
    for (const baseUrl of this.AUTH_API_URLS) {
      try {
        return await fetch(`${baseUrl}${path}`, options);
      } catch (e) {
        lastError = e as Error;
      }
    }
    throw lastError || new Error("所有认证服务器均不可达");
  }

  public getDeviceName(): string {
    try {
      const os = require('os');
      return `${os.hostname()} (${os.platform()})`;
    } catch {
      return "Obsidian 设备";
    }
  }

  public getDeviceId(): string {
    return this.deviceId;
  }

  /** 验证激活码 */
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
        this.plugin.settings.licenseToken = data.token;
        this.plugin.settings.licenseKey = licenseKey;
        this.plugin.settings.licenseProducts = data.products || [];
        await this.plugin.saveSettings();

        new Notice(`✅ ${data.msg}`);
        this.checkExpirationReminder();
        return true;
      } else {
        new Notice(`❌ ${data.msg || "验证失败"}`);
        return false;
      }
    } catch (error) {
      new Notice("❌ 无法连接到验证服务器");
      return false;
    }
  }

  /** 判断是否已激活 */
  public isActivated(): boolean {
    const products = this.plugin.settings.licenseProducts;
    if (!products || products.length === 0) {
      return !!this.plugin.settings.licenseToken;
    }
    const product = products.find((p: ProductSubscription) =>
      p.product_id === AuthService.PRODUCT_ID
    );
    return product?.status === 'active';
  }

  /** 静默验证 */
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
          mode: "silent",
        }),
      });
      const data = await response.json();
      if (data.success && data.token) {
        this.plugin.settings.licenseToken = data.token;
        this.plugin.settings.licenseProducts = data.products || [];
        await this.plugin.saveSettings();
        return true;
      }
      return false;
    } catch {
      return false;
    }
  }

  /** 解绑设备 */
  public async unbindDevice(): Promise<boolean> {
    if (!this.plugin.settings.licenseKey) {
      new Notice("没有找到当前激活信息");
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
        this.plugin.settings.licenseToken = undefined;
        this.plugin.settings.licenseKey = "";
        this.plugin.settings.licenseProducts = [];
        await this.plugin.saveSettings();
        new Notice(`✅ ${data.msg}`);
        return true;
      } else {
        new Notice(`❌ ${data.msg || "解绑失败"}`);
        return false;
      }
    } catch {
      new Notice("❌ 无法连接到服务器");
      return false;
    }
  }

  /** 检查到期提醒 */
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
          new Notice(`⚠️ Feishu Sync 订阅将在 ${days} 天后到期`, 10000);
        }
      }
    }
  }
}
```

## 5. UI 设计

### 5.1 侧边栏布局

```
┌─────────────────────────────────────────────────────┐
│  飞书同步                                    [设置]  │
├─────────────────────────────────────────────────────┤
│  🔑 凭证配置                                         │
│  ┌─────────────────────────────────────────────┐   │
│  │ [选择账号 ▼]              [+ 添加]          │   │
│  └─────────────────────────────────────────────┘   │
│                                                      │
│  🔗 URL 导入                                         │
│  ┌─────────────────────────────────────────────┐   │
│  │ [粘贴飞书文档链接...          ]    [导入]   │   │
│  └─────────────────────────────────────────────┘   │
│                                                      │
│  📚 知识库                              [刷新]      │
│  ┌─────────────────────────────────────────────┐   │
│  │ 📁 产品文档                          [导出] │   │
│  │ 📁 技术文档                          [导出] │   │
│  │ 📁 会议记录                          [导出] │   │
│  └─────────────────────────────────────────────┘   │
│                                                      │
│  ─────────────────────────────────────────────────  │
│  进度: ████████████░░░░░░░░ 60% (12/20)            │
│  正在导出: 产品需求文档.md                          │
└─────────────────────────────────────────────────────┘
```

### 5.2 功能权限矩阵

| 功能 | 免费版 | Pro 版 |
|------|--------|--------|
| 单文档导出 | ✅ | ✅ |
| URL 导入 | ✅ | ✅ |
| 知识库列表浏览 | ✅ | ✅ |
| 知识库批量导出 | ❌ | ✅ |
| 文档写回飞书 | ❌ | ✅ |
| 增量同步 | ❌ | ✅ |
| 图片本地化 | ❌ | ✅ |
| Block ID 导出 | ❌ | ✅ |
| 多设备漫游 | ❌ | ✅ (3台) |

## 6. 后端配置

需要在 hw-license-center 中注册新产品：

```sql
-- 添加产品
INSERT INTO Products (product_id, name, description, price)
VALUES ('feishu-sync', 'Feishu Sync', '飞书文档同步插件', 49);

-- 创建激活码
INSERT INTO Licenses (license_key, status, max_devices)
VALUES ('FEISHU-XXXX-XXXX-XXXX', 'inactive', 3);

-- 关联产品订阅
INSERT INTO Subscriptions (license_key, product_id, expires_at)
VALUES ('FEISHU-XXXX-XXXX-XXXX', 'feishu-sync', NULL);
```

## 7. 实现路线图

```
Phase 1: 基础架构 (1 周)
├── 项目脚手架 (manifest, package.json, tsconfig)
├── 类型定义 (types/)
├── FeishuClient API 客户端
└── 认证流程 (AuthService)

Phase 2: 核心功能 (1.5 周)
├── MarkdownConverter (Block → Markdown)
├── ExportService (导出服务)
├── ImageService (图片下载)
└── URL 解析器

Phase 3: UI 实现 (1 周)
├── 侧边栏视图 (FeishuSidebarView)
├── 认证弹窗 (AuthModal)
├── 知识库树形视图
└── 进度显示组件

Phase 4: 高级功能 (1 周)
├── 批量导出
├── 增量同步
├── 冲突检测
└── 错误重试

Phase 5: 优化与发布
├── 性能优化
├── 国际化
├── 文档完善
└── 发布到社区
```

## 8. 依赖

```json
{
  "dependencies": {
    "node-machine-id": "^1.1.12"
  },
  "devDependencies": {
    "@types/node": "^20.0.0",
    "builtin-modules": "^3.3.0",
    "esbuild": "^0.20.0",
    "obsidian": "latest",
    "typescript": "^5.0.0"
  }
}
```
