/**
 * Error Types
 */

/** Error codes for Feishu API */
export enum FeishuErrorCode {
  // Authentication errors
  CREDENTIAL_NOT_SET = 'CREDENTIAL_NOT_SET',
  TOKEN_EXPIRED = 'TOKEN_EXPIRED',
  TOKEN_INVALID = 'TOKEN_INVALID',

  // API errors
  NOT_FOUND = 404,
  FORBIDDEN = 403,
  UNAUTHORIZED = 401,
  RATE_LIMITED = 429,
  INTERNAL_ERROR = 500,

  // Network errors
  NETWORK_ERROR = 'NETWORK_ERROR',
  TIMEOUT = 'TIMEOUT',

  // Plugin errors
  INVALID_URL = 'INVALID_URL',
  PARSE_ERROR = 'PARSE_ERROR',
  FILE_ERROR = 'FILE_ERROR',
}

/** Error messages */
export const ErrorMessages: Record<string | number, string> = {
  [FeishuErrorCode.CREDENTIAL_NOT_SET]: 'Feishu credential not configured',
  [FeishuErrorCode.TOKEN_EXPIRED]: 'Access token has expired',
  [FeishuErrorCode.TOKEN_INVALID]: 'Invalid access token',
  [FeishuErrorCode.NOT_FOUND]: 'Resource not found',
  [FeishuErrorCode.FORBIDDEN]: 'Access forbidden',
  [FeishuErrorCode.UNAUTHORIZED]: 'Unauthorized access',
  [FeishuErrorCode.RATE_LIMITED]: 'Rate limited, please try again later',
  [FeishuErrorCode.INTERNAL_ERROR]: 'Internal server error',
  [FeishuErrorCode.NETWORK_ERROR]: 'Network error',
  [FeishuErrorCode.TIMEOUT]: 'Request timeout',
  [FeishuErrorCode.INVALID_URL]: 'Invalid Feishu URL',
  [FeishuErrorCode.PARSE_ERROR]: 'Failed to parse response',
  [FeishuErrorCode.FILE_ERROR]: 'File operation error',
};

/** Custom error class */
export class FeishuSyncError extends Error {
  constructor(
    public code: FeishuErrorCode | number | string,
    message?: string
  ) {
    super(message || ErrorMessages[code] || 'Unknown error');
    this.name = 'FeishuSyncError';
  }
}

/** Check if error is a FeishuSyncError */
export function isFeishuSyncError(error: unknown): error is FeishuSyncError {
  return error instanceof FeishuSyncError;
}

/** Get user-friendly error message */
export function getErrorMessage(error: unknown): string {
  if (isFeishuSyncError(error)) {
    return error.message;
  }

  if (error instanceof Error) {
    return error.message;
  }

  return String(error);
}
