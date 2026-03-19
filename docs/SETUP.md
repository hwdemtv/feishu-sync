# Feishu Sync 项目概述

## 项目位置
`D:\Obsidian插件\feishu-sync`

## 文件结构

```
feishu-sync/
├── docs/
│   └── ARCHITECTURE.md          # 架构设计文档
├── src/
│   ├── api/
│   │   └── feishu-client.ts     # 飞书 API 客户端
│   ├── modals/
│   │   └── auth-modal.ts        # 认证弹窗
│   ├── services/
│   │   └── auth-service.ts      # 激活码验证服务
│   ├── settings/
│   │   ├── settings-tab.ts      # 设置面板
│   │   └── sections/
│   │       ├── general-section.ts  # 通用设置
│   │       └── license-section.ts  # 激活码设置
│   ├── types/
│   │   ├── plugin-types.ts      # 插件类型定义
│   │   ├── feishu-types.ts      # 飞书数据类型
│   │   └── sync-types.ts        # 同步状态类型
│   ├── utils/
│   │   ├── error-types.ts       # 错误类型
│   │   ├── folder-suggest.ts    # 文件夹自动完成
│   │   ├── markdown-converter.ts # Markdown 转换器
│   │   └── url-parser.ts        # URL 解析器
│   ├── views/
│   │   └── feishu-sidebar-view.ts # 侧边栏视图
│   ├── icons.ts                 # 自定义图标
│   └── main.ts                  # 插件入口
├── styles.css                   # 样式文件
├── manifest.json                # Obsidian 插件清单
├── package.json                 # NPM 配置
├── tsconfig.json                # TypeScript 配置
├── esbuild.config.mjs           # 构建配置
└── .gitignore                   # Git 忽略规则
```

## 开发步骤

### 1. 安装依赖
```bash
cd D:/Obsidian插件/feishu-sync
npm install
```

### 2. 开发模式
```bash
npm run dev
```

### 3. 构建生产版本
```bash
npm run build
```

## 功能权限矩阵

| 功能 | 免费版 | Pro 版 |
|------|--------|--------|
| 单文档导出 | ✅ | ✅ |
| URL 导入 | ✅ | ✅ |
| 知识库列表浏览 | ✅ | ✅ |
| 知识库批量导出 | ❌ | ✅ |
| 文档写回飞书 | ❌ | ✅ |
| 增量同步 | ❌ | ✅ |
| 图片本地化 | ❌ | ✅ |

## 激活码系统集成

### 后端配置 (hw-license-center)

在 `hw-license-center` 中注册新产品：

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

### 客户端集成

- `AuthService` 类处理所有激活码验证逻辑
- 支持多域名容灾 (km.hwdemtv.com, kami.hwdemtv.com, workers.dev)
- 支持 JWT Token 离线验证
- 支持设备解绑和重绑

## 飞书 API 权限配置

在飞书开放平台创建应用时，需要开通以下权限（注意区分“应用权限”与“用户权限”）：

### 1. 应用权限 (机器人访问)
用于机器人身份直接读取文档。
- `docx:document:readonly`：读取文档内容
- `wiki:wiki:readonly`：读取知识库列表
- `drive:drive:readonly`：读取云空间文件
- `sheets:spreadsheet:readonly`：读取电子表格

### 2. 用户权限 (方案 B 必需)
用于插件代用户身份访问私密文档。在“权限管理 -> 用户权限”中开通：
- `查看、管理知识库 (wiki:wiki)`
- `获取知识库空间信息 (wiki:space:retrieve)`
- `查看、预览、阅读和下载云空间文件 (drive:file:readonly)`

### 3. 重定向 URL 配置 (方案 B 必需)
在“安全设置 -> 重定向 URL”中添加：
`http://127.0.0.1:28131/callback`

> [!IMPORTANT]
> 每次修改权限后，必须在“版本管理与发布”中**创建一个新版本并发布**，权限才会生效。

## 下一步工作

1. **增量同步** - 基于文档 revision 实现增量更新
2. **文档写回** - 实现从 Obsidian 发送内容到飞书
3. **单元测试** - 完善 Vitest 测试覆盖率

## 相关链接

- [飞书开放平台](https://open.feishu.cn/)
- [Obsidian API 文档](https://docs.obsidian.md/Reference/TypeScript+API)
- [hw-license-center](D:/Obsidian插件/hw-license-center)
- GitHub leemysw/feishu-docx