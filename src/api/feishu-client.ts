/**
 * Feishu API Client
 *
 * Handles all communication with Feishu/Lark Open API
 */

import { requestUrl, request, RequestUrlParam, Notice } from 'obsidian';
import type { FeishuCredential } from '../types/plugin-types';

const FEISHU_BASE_URL = 'https://open.feishu.cn';
const LARK_BASE_URL = 'https://open.larksuite.com';

/** Feishu API Error */
export class FeishuAPIError extends Error {
  constructor(
    public code: number | string,
    message: string
  ) {
    super(message);
    this.name = 'FeishuAPIError';
  }
}

/**
 * Feishu API Client (Singleton)
 */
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

  /** Reset instance (for testing or logout) */
  static reset(): void {
    FeishuClient.instance = null as any;
  }

  /** Set credential */
  setCredential(credential: FeishuCredential): void {
    this.credential = credential;
    this.tenantToken = null;
    this.tokenExpiresAt = 0;
  }

  /** Clear credential */
  clearCredential(): void {
    this.credential = null;
    this.tenantToken = null;
    this.tokenExpiresAt = 0;
  }

  /** Get current credential */
  getCredential(): FeishuCredential | null {
    return this.credential;
  }

  /** Check if credential is set */
  hasCredential(): boolean {
    return this.credential !== null;
  }

  /**
   * Get tenant_access_token
   * Auto-refresh if expired
   */
  async getTenantToken(): Promise<string> {
    if (!this.credential) {
      throw new FeishuAPIError('CREDENTIAL_NOT_SET', 'Feishu credential not configured');
    }

    // Return cached token if not expired
    if (this.tenantToken && Date.now() < this.tokenExpiresAt) {
      return this.tenantToken;
    }

    const baseUrl = this.credential.isLark ? LARK_BASE_URL : FEISHU_BASE_URL;
    const url = `${baseUrl}/open-apis/auth/v3/tenant_access_token/internal`;

    try {
      const appId = this.credential.appId.trim();
      const appSecret = this.credential.appSecret.trim();

      console.log(`[FeishuSync] Fetching tenant token for AppID: ${appId}`);

      const response = await requestUrl({
        url,
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          app_id: appId,
          app_secret: appSecret,
        }),
      });

      if (!response.json) {
        throw new Error(`Auth response is not JSON (Status ${response.status})`);
      }

      if (response.json.code !== 0) {
        throw new Error(response.json.msg || 'Failed to fetch token');
      }

      const token = response.json.tenant_access_token;
      if (!token) {
        throw new Error('Response missing tenant_access_token');
      }

      this.tenantToken = token;
      this.tokenExpiresAt = Date.now() + (response.json.expire || 3600) * 1000;
      
      console.log(`[FeishuSync] Successfully obtained token (starts with: ${token.substring(0, 10)}...)`);
      
      return token;
    } catch (error) {
      if (error instanceof FeishuAPIError) throw error;
      const msg = error instanceof Error ? error.message : String(error);
      console.error(`[FeishuSync] Token Fetch Error:`, error);
      throw new FeishuAPIError('NETWORK_ERROR', `Network error while fetching token: ${msg}`);
    }
  }

  /**
   * Adaptive request method with identity fallback
   */
  async request<T>(
    path: string,
    method: 'GET' | 'POST' | 'PUT' | 'DELETE' = 'GET',
    body?: any
  ): Promise<T> {
    const cred = this.credential;
    if (!cred) throw new Error('No credential set');
    
    console.log(`[FeishuSync] Requesting ${path} using Credential ID: ${cred.id}`);

    // 1. Try Tenant Token First (Robot Mode)
    try {
      const tenantToken = await this.getTenantToken();
      return await this.performRawRequest<T>(path, method, body, tenantToken);
    } catch (error) {
      const errorCode = error instanceof FeishuAPIError ? Number(error.code) : 0;
      console.log(`[FeishuSync] Request failed. Code: ${errorCode}, Msg: ${error.message}`);
      console.log(`[FeishuSync] Check potential fallback: ID=${cred.id}, HasUserToken=${!!cred.userAccessToken}, HasRefreshToken=${!!cred.userRefreshToken}`);
      
      const lowerMsg = error.message.toLowerCase();
      const isPermissionError = 
        [131006, 99991672, 99991663, 131003, 1770032, 10001].includes(errorCode) ||
        (error instanceof Error && (
          lowerMsg.includes('permission') || 
          lowerMsg.includes('forbidden') || 
          lowerMsg.includes('403') ||
          lowerMsg.includes('access denied')
        ));

      if (isPermissionError && (cred.userAccessToken || cred.userRefreshToken)) {
        console.log('[FeishuSync] Attempting fallback to User Identity (Scheme B)...');
        
        // Ensure user token is valid
        let userToken = cred.userAccessToken;
        if (!userToken || (cred.userTokenExpiresAt && Date.now() > cred.userTokenExpiresAt - 300000)) {
          if (cred.userRefreshToken) {
            try {
              const refreshResult = await this.refreshUserAccessToken();
              userToken = refreshResult.userAccessToken;
            } catch (refreshErr) {
              console.warn('[FeishuSync] Failed to refresh user token during fallback', refreshErr);
            }
          }
        }

        if (userToken) {
          try {
            return await this.performRawRequest<T>(path, method, body, userToken);
          } catch (userError) {
            console.error('[FeishuSync] Both identities failed for path:', path, userError);
            if (userError instanceof FeishuAPIError && Number(userError.code) === 131006) {
              userError.message = `[权限仍被拒绝] 机器人与用户身份均无权访问。请检查：
1. 飞书后台“权限管理 -> 用户权限”下是否已勾选 Wiki 相关权限
2. 应用是否已发布新版本并审核通过`;
            }
            throw userError;
          }
        }
      }
      
      throw error;
    }
  }

  /**
   * Core HTTP implementation wrapping rawHttpRequest
   */
  private async performRawRequest<T>(
    path: string,
    method: string,
    body: any,
    token: string
  ): Promise<T> {
    const cred = this.credential!;
    const baseUrl = cred.isLark ? LARK_BASE_URL : FEISHU_BASE_URL;
    const fullPath = `/open-apis${path.startsWith('/') ? path : '/' + path}`;
    const url = `${baseUrl}${fullPath}`;
    
    const headers: Record<string, string> = {
      'Authorization': `Bearer ${token.trim()}`,
    };

    if (method !== 'GET') {
      headers['Content-Type'] = 'application/json; charset=utf-8';
    }

    const bodyStr = (method !== 'GET' && body) ? JSON.stringify(body) : undefined;
    
    console.log(`[FeishuSync] Sending: ${method} ${url}`);
    const data = await this.rawHttpRequest(url, method, headers, bodyStr);
    return data as T;
  }

  /**
   * 使用 Node.js https 模块发送原始 HTTP 请求
   * 绕过 Obsidian requestUrl 在 400 时丢弃响应体的问题
   */
  private rawHttpRequest(
    url: string, 
    method: string, 
    headers: Record<string, string>,
    body?: string
  ): Promise<any> {
    return new Promise((resolve, reject) => {
      const parsedUrl = new URL(url);
      
      // 使用 eval('require') 绕过 esbuild 打包
      const https = (eval)('require')('https');
      
      const options = {
        hostname: parsedUrl.hostname,
        port: 443,
        path: parsedUrl.pathname + parsedUrl.search,
        method: method,
        headers: {
          ...headers,
        },
      };

      console.log(`[FeishuSync] Raw HTTPS Request: ${method} ${url}`);

      const req = https.request(options, (res: any) => {
        let data = '';
        res.on('data', (chunk: any) => { data += chunk; });
        res.on('end', () => {
          console.log(`[FeishuSync] Raw Response Status: ${res.statusCode}`);
          console.log(`[FeishuSync] Raw Response Headers:`, JSON.stringify(res.headers));
          console.log(`[FeishuSync] Raw Response Body: ${data}`);

          try {
            const parsed = JSON.parse(data);
            
            if (parsed.code === 0) {
              resolve(parsed.data);
            } else {
              console.error(`[FeishuSync] Feishu API Error Code: ${parsed.code}, Msg: ${parsed.msg}`);
              reject(new FeishuAPIError(parsed.code, parsed.msg || `API error code: ${parsed.code}`));
            }
          } catch (parseErr) {
            console.error(`[FeishuSync] Non-JSON response body: ${data}`);
            reject(new FeishuAPIError('PARSE_ERROR', `Non-JSON response (status ${res.statusCode}): ${data.substring(0, 200)}`));
          }
        });
      });

      req.on('error', (e: any) => {
        console.error(`[FeishuSync] HTTPS request error:`, e);
        reject(new FeishuAPIError('NETWORK_ERROR', `HTTPS error: ${e.message}`));
      });

      if (body) {
        req.write(body);
      }
      req.end();
    });
  }

  // ==================== Document API ====================

  /**
   * Get document metadata
   */
  async getDocument(documentId: string): Promise<{
    document: { document_id: string; title: string; revision_id: number };
  }> {
    return this.request(`/docx/v1/documents/${documentId}`);
  }

  /**
   * Get all blocks in a document
   */
  async getDocumentBlocks(documentId: string, pageSize: number = 500): Promise<{
    items: any[];
    page_token?: string;
    has_more: boolean;
  }> {
    return this.request(`/docx/v1/documents/${documentId}/blocks?page_size=${pageSize}`);
  }

  /**
   * Get block by ID
   */
  async getBlock(documentId: string, blockId: string): Promise<{
    block: any;
  }> {
    return this.request(`/docx/v1/documents/${documentId}/blocks/${blockId}`);
  }

  // ==================== Wiki API ====================

  /**
   * Get wiki spaces list
   */
  async getWikiSpaces(pageSize: number = 20): Promise<{
    items: { space_id: string; name: string; description: string }[];
    page_token?: string;
    has_more: boolean;
  }> {
    return this.request(`/wiki/v2/spaces?page_size=${pageSize}`);
  }

  /**
   * Get wiki nodes (documents in a wiki space)
   */
  async getWikiNodes(
    spaceId: string,
    parentNodeId?: string,
    pageSize: number = 50
  ): Promise<{
    items: any[];
    page_token?: string;
    has_more: boolean;
  }> {
    let path = `/wiki/v2/spaces/${spaceId}/nodes?page_size=${pageSize}`;
    if (parentNodeId) {
      path += `&parent_node_id=${parentNodeId}`;
    }
    return this.request(path);
  }

  /**
   * Get wiki node info by node ID
   */
  async getWikiNode(nodeId: string): Promise<{
    node: {
      node_id: string;
      obj_type: string;
      obj_token: string;
      parent_node_id: string;
      title: string;
    };
  }> {
    return this.request(`/wiki/v2/spaces/get_node?token=${nodeId}&obj_type=wiki`);
  }

  /**
   * Get all wiki nodes recursively
   */
  async getAllWikiNodes(spaceId: string, parentNodeId?: string): Promise<any[]> {
    const allNodes: any[] = [];

    const fetchNodes = async (parentId?: string) => {
      const response = await this.getWikiNodes(spaceId, parentId);

      for (const item of response.items) {
        allNodes.push(item);

        // Recursively fetch children if has_child
        if (item.has_child) {
          await fetchNodes(item.node_id);
        }
      }
    };

    await fetchNodes(parentNodeId);
    return allNodes;
  }

  // ==================== Drive API ====================

  /**
   * Get drive files list
   */
  async getDriveFiles(folderToken?: string, pageSize: number = 50): Promise<{
    files: any[];
    page_token?: string;
    has_more: boolean;
  }> {
    const token = folderToken || 'root';
    return this.request(`/drive/v1/files?folder_token=${token}&page_size=${pageSize}`);
  }

  /**
   * Get file metadata
   */
  async getFileMetadata(fileToken: string): Promise<{
    file: any;
  }> {
    return this.request(`/drive/v1/files/${fileToken}`);
  }

  // ==================== Bitable API ====================

  /**
   * Get bitable records
   */
  async getBitableRecords(appToken: string, tableId: string, pageSize: number = 500): Promise<{
    items: any[];
    page_token?: string;
    has_more: boolean;
  }> {
    return this.request(`/bitable/v1/apps/${appToken}/tables/${tableId}/records?page_size=${pageSize}`);
  }

  /**
   * Get bitable fields
   */
  async getBitableFields(appToken: string, tableId: string): Promise<{
    items: any[];
  }> {
    return this.request(`/bitable/v1/apps/${appToken}/tables/${tableId}/fields`);
  }

  // ==================== Sheet API ====================

  /**
   * Get spreadsheet metadata
   */
  async getSpreadsheet(spreadsheetToken: string): Promise<{
    spreadsheet: any;
  }> {
    return this.request(`/sheets/v3/spreadsheets/${spreadsheetToken}`);
  }

  /**
   * Get sheet data
   */
  async getSheetData(spreadsheetToken: string, sheetId: string, range?: string): Promise<{
    valueRange: {
      range: string;
      values: any[][];
    };
  }> {
    let path = `/sheets/v2/spreadsheets/${spreadsheetToken}/values/${sheetId}`;
    if (range) {
      path += `!${range}`;
    }
    return this.request(path);
  }

  // ==================== Image API ====================

  /**
   * Get image download URL
   */
  async getImageUrl(fileToken: string): Promise<string> {
    const baseUrl = this.credential?.isLark ? LARK_BASE_URL : FEISHU_BASE_URL;
    const token = await this.getTenantToken();

    return `${baseUrl}/drive/v1/files/${fileToken}/download?extra={"bitablePerm":{"tableId":"","revId":"","fieldId":"","recordId":""}}`;
  }

  /**
   * Download image as ArrayBuffer
   */
  async downloadImage(fileToken: string): Promise<ArrayBuffer> {
    const token = await this.getTenantToken();
    const baseUrl = this.credential?.isLark ? LARK_BASE_URL : FEISHU_BASE_URL;
    const url = `${baseUrl}/drive/v1/files/${fileToken}/download`;

    const response = await requestUrl({
      url,
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${token}`,
      },
    });

    return response.arrayBuffer;
  }

  /**
   * Get app access token (for authen APIs)
   */
  async getAppAccessToken(): Promise<string> {
    if (!this.credential) throw new Error('No credential set');
    const baseUrl = this.credential.isLark ? LARK_BASE_URL : FEISHU_BASE_URL;
    const url = `${baseUrl}/open-apis/auth/v3/app_access_token/internal`;

    const response = await requestUrl({
      url,
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        app_id: this.credential.appId.trim(),
        app_secret: this.credential.appSecret.trim(),
      }),
    });

    if (response.json?.code !== 0) {
      throw new Error(response.json?.msg || 'Failed to fetch app token');
    }

    return response.json.app_access_token;
  }

  /**
   * Exchange code for user access token
   */
  async getUserAccessTokenByCode(code: string): Promise<Partial<FeishuCredential>> {
    if (!this.credential) throw new Error('No credential set');
    const appToken = await this.getAppAccessToken();
    const baseUrl = this.credential.isLark ? LARK_BASE_URL : FEISHU_BASE_URL;
    const url = `${baseUrl}/open-apis/authen/v1/access_token`;

    const response = await requestUrl({
      url,
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${appToken}`
      },
      body: JSON.stringify({
        grant_type: 'authorization_code',
        code: code,
      }),
    });

    if (response.json?.code !== 0) {
      throw new Error(response.json?.msg || 'User token exchange failed');
    }

    const data = response.json.data;
    return {
      userAccessToken: data.access_token,
      userRefreshToken: data.refresh_token,
      userTokenExpiresAt: Date.now() + (data.expires_in || 7200) * 1000,
      userRefreshTokenExpiresAt: Date.now() + (data.refresh_expires_in || 2592000) * 1000,
      userName: data.name,
      userAvatar: data.avatar_url,
    };
  }

  /**
   * Refresh user access token
   */
  async refreshUserAccessToken(): Promise<Partial<FeishuCredential>> {
    const cred = this.credential;
    if (!cred || !cred.userRefreshToken) throw new Error('No refresh token available');

    const appToken = await this.getAppAccessToken();
    const baseUrl = cred.isLark ? LARK_BASE_URL : FEISHU_BASE_URL;
    const url = `${baseUrl}/open-apis/authen/v1/refresh_access_token`;

    const response = await requestUrl({
      url,
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${appToken}`
      },
      body: JSON.stringify({
        grant_type: 'refresh_token',
        refresh_token: cred.userRefreshToken,
      }),
    });

    // If refresh token is invalid/expired, we should clear it
    if (response.json?.code !== 0) {
      console.warn('[FeishuSync] Refresh token invalid, clearing user session');
      return {
        userAccessToken: undefined,
        userRefreshToken: undefined,
        userTokenExpiresAt: undefined,
      };
    }

    const data = response.json.data;
    const update = {
      userAccessToken: data.access_token,
      userRefreshToken: data.refresh_token,
      userTokenExpiresAt: Date.now() + (data.expires_in || 7200) * 1000,
      userRefreshTokenExpiresAt: Date.now() + (data.refresh_expires_in || 2592000) * 1000,
    };

    // Update the local credential object too
    if (this.credential) {
      Object.assign(this.credential, update);
    }
    
    return update;
  }
}
