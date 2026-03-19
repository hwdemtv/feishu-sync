/**
 * URL Parser
 *
 * Parse Feishu URLs to extract document type and ID
 */

export interface ParsedUrl {
  type: 'docx' | 'wiki' | 'sheet' | 'bitable' | 'drive' | 'unknown';
  id: string;
  nodeId?: string;
  originalUrl: string;
}

/**
 * Parse Feishu URL to extract document info
 *
 * Supported formats:
 * - https://xxx.feishu.cn/docx/xxx
 * - https://xxx.feishu.cn/wiki/xxx
 * - https://xxx.feishu.cn/sheets/xxx
 * - https://xxx.feishu.cn/base/xxx
 * - https://xxx.feishu.cn/drive/folder/xxx
 */
export function parseFeishuUrl(url: string): ParsedUrl {
  const result: ParsedUrl = {
    type: 'unknown',
    id: '',
    originalUrl: url,
  };

  // Normalize URL
  let normalizedUrl = url.trim();

  // Add protocol if missing
  if (!normalizedUrl.startsWith('http')) {
    normalizedUrl = 'https://' + normalizedUrl;
  }

  // Remove trailing slash
  normalizedUrl = normalizedUrl.replace(/\/$/, '');

  try {
    const urlObj = new URL(normalizedUrl);
    const pathParts = urlObj.pathname.split('/').filter(Boolean);

    // Check if it's Lark (overseas version)
    // larksuite.com vs feishu.cn

    if (pathParts.length >= 2) {
      const type = pathParts[0];
      const id = pathParts[1];

      switch (type) {
        case 'docx':
          result.type = 'docx';
          result.id = id;
          break;

        case 'wiki':
          result.type = 'wiki';
          result.id = id;
          // Check for node_id in query params
          const nodeId = urlObj.searchParams.get('node_id') || urlObj.searchParams.get('nodeId');
          if (nodeId) {
            result.nodeId = nodeId;
          }
          break;

        case 'sheets':
        case 'spreadsheet':
          result.type = 'sheet';
          result.id = id;
          break;

        case 'base':
        case 'bitable':
          result.type = 'bitable';
          result.id = id;
          break;

        case 'drive':
          if (pathParts[1] === 'folder' && pathParts[2]) {
            result.type = 'drive';
            result.id = pathParts[2];
          } else {
            result.type = 'drive';
            result.id = id;
          }
          break;

        default:
          // Try to match other patterns
          if (id && id.length > 10) {
            result.id = id;
          }
      }
    }

    // Check for obj_type and obj_token in query params (from wiki redirect)
    const objType = urlObj.searchParams.get('obj_type');
    const objToken = urlObj.searchParams.get('obj_token');

    if (objType && objToken) {
      switch (objType) {
        case 'docx':
          result.type = 'docx';
          result.id = objToken;
          break;
        case 'sheet':
          result.type = 'sheet';
          result.id = objToken;
          break;
        case 'bitable':
          result.type = 'bitable';
          result.id = objToken;
          break;
        case 'wiki':
          result.type = 'wiki';
          result.id = objToken;
          break;
      }
    }

  } catch (e) {
    console.error('Failed to parse URL:', e);
  }

  return result;
}

/**
 * Check if URL is a valid Feishu URL
 */
export function isFeishuUrl(url: string): boolean {
  try {
    const urlObj = new URL(url.trim());
    return urlObj.hostname.endsWith('feishu.cn') || urlObj.hostname.endsWith('larksuite.com');
  } catch {
    return false;
  }
}

/**
 * Get document ID from various URL formats
 */
export function extractDocumentId(url: string): string | null {
  const parsed = parseFeishuUrl(url);
  return parsed.id || null;
}

/**
 * Build Feishu URL from document info
 */
export function buildFeishuUrl(
  type: 'docx' | 'wiki' | 'sheet' | 'bitable',
  id: string,
  isLark: boolean = false
): string {
  const domain = isLark ? 'larksuite.com' : 'feishu.cn';
  return `https://xxx.${domain}/${type}/${id}`;
}
