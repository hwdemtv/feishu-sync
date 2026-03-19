/**
 * Sync Status Types
 */

/** 同步状态 */
export interface SyncStatus {
  isSyncing: boolean;
  lastSyncTime: number | null;
  totalDocs: number;
  syncedDocs: number;
  failedDocs: number;
  errors: SyncError[];
}

/** 同步错误 */
export interface SyncError {
  docId: string;
  docTitle: string;
  error: string;
  timestamp: number;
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
  spaceId?: string;
  spaceName?: string;
}

/** 同步任务项 */
export interface SyncTaskItem {
  docId: string;
  docTitle: string;
  docUrl: string;
  docType: 'docx' | 'wiki' | 'sheet' | 'bitable';
  status: 'pending' | 'syncing' | 'completed' | 'failed' | 'skipped';
  localPath?: string;
  error?: string;
  retryCount?: number;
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
  size?: number;
}

/** 冲突类型 */
export type ConflictType = 'local_newer' | 'remote_newer' | 'both_modified';

/** 冲突信息 */
export interface ConflictInfo {
  docId: string;
  docTitle: string;
  type: ConflictType;
  localModifiedTime: number;
  remoteModifiedTime: number;
  suggestedAction: 'use_local' | 'use_remote' | 'merge';
}

/** 同步模式 */
export type SyncMode = 'full' | 'incremental';

/** 同步方向 */
export type SyncDirection = 'download' | 'upload' | 'bidirectional';
