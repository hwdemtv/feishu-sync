/**
 * OAuth Service
 *
 * Handles Feishu OAuth2 flow using a local HTTP server for callback
 */

import { Notice } from 'obsidian';
import type FeishuSyncPlugin from '../main';
import { FeishuClient } from '../api/feishu-client';
import type { FeishuCredential } from '../types/plugin-types';

export class OAuthService {
  private static readonly CALLBACK_PORT = 28131;
  private static readonly REDIRECT_URI = `http://127.0.0.1:${OAuthService.CALLBACK_PORT}/callback`;

  constructor(private plugin: FeishuSyncPlugin) {}

  /**
   * Start the OAuth flow
   */
  public async startAuth(credential: FeishuCredential): Promise<boolean> {
    return new Promise((resolve) => {
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      const http = require('http');
      
      const server = http.createServer(async (req: any, res: any) => {
        const url = new URL(req.url, `http://${req.headers.host}`);
        
        if (url.pathname === '/callback') {
          const code = url.searchParams.get('code');
          
          if (code) {
            try {
              // Exchange code for token
              const success = await this.handleCallback(code, credential);
              
              if (success) {
                res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
                res.end('<h1>授权成功！</h1><p>您可以关闭此窗口并返回 Obsidian。</p>');
                
                // Close server after a short delay
                setTimeout(() => server.close(), 2000);
                resolve(true);
              } else {
                throw new Error('Token exchange failed');
              }
            } catch (error) {
              res.writeHead(500, { 'Content-Type': 'text/html; charset=utf-8' });
              res.end(`<h1>授权失败</h1><p>错误信息: ${error}</p>`);
              setTimeout(() => server.close(), 2000);
              resolve(false);
            }
          } else {
            res.writeHead(400, { 'Content-Type': 'text/html; charset=utf-8' });
            res.end('<h1>授权码缺失</h1>');
            setTimeout(() => server.close(), 2000);
            resolve(false);
          }
        } else {
          res.writeHead(404);
          res.end();
        }
      });

      server.on('error', (err: any) => {
        console.error('[FeishuSync] OAuth server error:', err);
        new Notice('无法启动本地授权服务器，端口可能被占用');
        resolve(false);
      });

      server.listen(OAuthService.CALLBACK_PORT, '127.0.0.1', () => {
        console.log(`[FeishuSync] OAuth server listening on port ${OAuthService.CALLBACK_PORT}`);
        
        // Open browser
        const authUrl = this.getAuthUrl(credential.appId, credential.isLark);
        window.open(authUrl);
      });

      // Timeout after 5 minutes
      setTimeout(() => {
        if (server.listening) {
          server.close();
          new Notice('授权超时，请重试');
          resolve(false);
        }
      }, 5 * 60 * 1000);
    });
  }

  /**
   * Construct Feishu Auth URL
   */
  private getAuthUrl(appId: string, isLark: boolean): string {
    const baseUrl = isLark ? 'https://open.larksuite.com' : 'https://open.feishu.cn';
    const params = new URLSearchParams({
      app_id: appId,
      redirect_uri: OAuthService.REDIRECT_URI,
      state: 'feishu-sync-obsidian',
      // We need these scopes for schemes B
      // docx:document:readonly, wiki:metainfo:readonly, drive:file:readonly etc.
    });
    
    return `${baseUrl}/open-apis/authen/v1/index?${params.toString()}`;
  }

  /**
   * Exchange code for user token
   */
  private async handleCallback(code: string, credential: FeishuCredential): Promise<boolean> {
    const client = FeishuClient.getInstance();
    client.setCredential(credential);
    
    try {
      const result = await client.getUserAccessTokenByCode(code);
      
      if (result) {
        // Find the credential in plugin settings and update it
        const index = this.plugin.settings.credentials.findIndex(c => c.id === credential.id);
        if (index !== -1) {
          const targetCred = this.plugin.settings.credentials[index];
          Object.assign(targetCred, result);
          
          // Sync to client if it's the active one
          if (this.plugin.settings.activeCredential === targetCred.id) {
            client.setCredential(targetCred);
          }
          
          await this.plugin.saveSettings();
          return true;
        }
      }
      return false;
    } catch (error) {
      console.error('[FeishuSync] OAuth callback handler error:', error);
      return false;
    }
  }
}
