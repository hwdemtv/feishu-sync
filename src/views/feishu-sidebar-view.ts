/**
 * Feishu Sidebar View
 */

import { ItemView, Notice, WorkspaceLeaf, Setting } from 'obsidian';
import type FeishuSyncPlugin from '../main';
import { FeishuClient } from '../api/feishu-client';
import { parseFeishuUrl } from '../utils/url-parser';
import { MarkdownConverter } from '../utils/markdown-converter';
import { AuthModal } from '../modals/auth-modal';
import type { WikiSpace } from '../types/feishu-types';
import { t } from '../i18n/helpers';

export const VIEW_TYPE_FEISHU_SIDEBAR = 'feishu-sync-sidebar';

export class FeishuSidebarView extends ItemView {
  private plugin: FeishuSyncPlugin;
  private client: FeishuClient;

  // UI elements
  private authSectionEl: HTMLElement;
  private wikiSectionEl: HTMLElement;
  private importSectionEl: HTMLElement;
  private progressEl: HTMLElement;

  constructor(leaf: WorkspaceLeaf, plugin: FeishuSyncPlugin) {
    super(leaf);
    this.plugin = plugin;
    this.client = FeishuClient.getInstance();
  }

  getViewType(): string {
    return VIEW_TYPE_FEISHU_SIDEBAR;
  }

  getDisplayText(): string {
    return t('SIDEBAR_TITLE');
  }

  getIcon(): string {
    return 'feishu-icon';
  }

  async onOpen() {
    this.containerEl = this.containerEl.children[1] as HTMLElement;
    this.containerEl.empty();
    this.containerEl.addClass('feishu-sync-container');

    // Render sections
    this.renderAuthSection();
    this.renderImportSection();
    this.renderWikiSection();
    this.renderProgressSection();

    // Load wiki spaces if credential is set
    if (this.client.hasCredential()) {
      await this.loadWikiSpaces();
    }

    // Register event for URL import
    this.registerEvent(
      (this.app.workspace as any).on('feishu-sync:import-url', (url: string) => {
        this.importFromUrl(url);
      })
    );
  }

  /**
   * Render authentication section
   */
  private renderAuthSection() {
    // If element doesn't exist, create it. If it exists, empty it.
    if (!this.authSectionEl || !this.authSectionEl.parentElement) {
      this.authSectionEl = this.containerEl.createDiv({ cls: 'auth-section' });
    } else {
      this.authSectionEl.empty();
    }

    const header = this.authSectionEl.createDiv({ cls: 'section-header' });
    header.createEl('span', { text: t('ACCOUNT_SECTION_TITLE') });

    const form = this.authSectionEl.createDiv({ cls: 'auth-form' });

    // Account selector
    const accountSelect = form.createEl('select', { cls: 'account-select' });
    accountSelect.createEl('option', { text: t('SELECT_ACCOUNT'), value: '' });

    this.plugin.settings.credentials.forEach(cred => {
      const option = accountSelect.createEl('option', {
        text: cred.name,
        value: cred.id,
      });
      if (this.plugin.settings.activeCredential === cred.id) {
        option.selected = true;
      }
    });

    accountSelect.onchange = async () => {
      const value = accountSelect.value;
      if (value) {
        const cred = this.plugin.settings.credentials.find(c => c.id === value);
        if (cred) {
          this.client.setCredential(cred);
          this.plugin.settings.activeCredential = value;
          await this.plugin.saveSettings();
          await this.loadWikiSpaces();
          this.renderAuthSection(); // Re-render to update edit/delete buttons status
        }
      }
    };

    // Action buttons group
    const actions = form.createDiv({ cls: 'auth-actions' });
    
    // Edit button
    const editBtn = actions.createEl('button', { text: t('BUTTON_EDIT'), cls: 'edit-account-btn' });
    editBtn.disabled = !this.plugin.settings.activeCredential;
    editBtn.onClickEvent(() => {
      const activeId = this.plugin.settings.activeCredential;
      const cred = this.plugin.settings.credentials.find(c => c.id === activeId);
      if (cred) {
      new AuthModal(this.app, this.plugin, async (updatedData: any) => {
        const index = this.plugin.settings.credentials.findIndex(c => c.id === updatedData.id);
        if (index !== -1) {
          const targetCred = this.plugin.settings.credentials[index];
          Object.assign(targetCred, updatedData);
          
          // Sync to client if it's the active one
          if (this.plugin.settings.activeCredential === targetCred.id) {
            this.client.setCredential(targetCred);
          }
          await this.plugin.saveSettings();
          this.renderAuthSection();
        }
      }, cred).open();
      }
    });

    // Delete button
    const deleteBtn = actions.createEl('button', { text: t('BUTTON_DELETE'), cls: 'delete-account-btn' });
    deleteBtn.disabled = !this.plugin.settings.activeCredential;
    deleteBtn.onClickEvent(async () => {
      const activeId = this.plugin.settings.activeCredential;
      if (confirm(t('NOTICE_DELETE_CONFIRM'))) {
        this.plugin.settings.credentials = this.plugin.settings.credentials.filter(c => c.id !== activeId);
        this.plugin.settings.activeCredential = '';
        this.client.clearCredential();
        await this.plugin.saveSettings();
        new Notice(t('NOTICE_DELETE_SUCCESS'));
        this.renderAuthSection();
        this.renderWikiSection();
      }
    });

    // Add account button
    const addBtn = form.createEl('button', { text: t('ADD_ACCOUNT'), cls: 'add-account-btn' });
    addBtn.onClickEvent(() => {
      new AuthModal(this.app, this.plugin, async (credential: any) => {
        this.plugin.settings.credentials.push(credential);
        await this.plugin.saveSettings();
        this.renderAuthSection();
      }).open();
    });
  }

  /**
   * Render URL import section
   */
  private renderImportSection() {
    if (!this.importSectionEl || !this.importSectionEl.parentElement) {
      this.importSectionEl = this.containerEl.createDiv({ cls: 'import-section' });
    } else {
      this.importSectionEl.empty();
    }

    const header = this.importSectionEl.createDiv({ cls: 'section-header' });
    header.createEl('span', { text: t('IMPORT_SECTION_TITLE') });

    const inputGroup = this.importSectionEl.createDiv({ cls: 'input-group' });

    const urlInput = inputGroup.createEl('input', {
      attr: { placeholder: t('URL_PLACEHOLDER'), type: 'text' },
      cls: 'url-input',
    });

    const importBtn = inputGroup.createEl('button', { text: t('IMPORT_BUTTON'), cls: 'import-btn' });

    importBtn.onClickEvent(async () => {
      const url = urlInput.value.trim();
      if (!url) {
        new Notice(t('NOTICE_ENTER_URL'));
        return;
      }

      await this.importFromUrl(url);
    });
  }

  /**
   * Render wiki section
   */
  private renderWikiSection() {
    if (!this.wikiSectionEl || !this.wikiSectionEl.parentElement) {
      this.wikiSectionEl = this.containerEl.createDiv({ cls: 'wiki-section' });
    } else {
      this.wikiSectionEl.empty();
    }

    const header = this.wikiSectionEl.createDiv({ cls: 'section-header' });
    header.createEl('span', { text: t('WIKI_SECTION_TITLE') });

    const refreshBtn = header.createEl('button', { text: t('REFRESH_BUTTON'), cls: 'refresh-btn' });
    refreshBtn.onClickEvent(() => {
      if (this.client.hasCredential()) {
        this.loadWikiSpaces();
      } else {
        new Notice(t('NOTICE_AUTH_MISSING'));
      }
    });

    // Placeholder for list
    this.wikiSectionEl.createDiv({ cls: 'wiki-list-container' });
  }

  /**
   * Render progress section
   */
  private renderProgressSection() {
    if (!this.progressEl || !this.progressEl.parentElement) {
      this.progressEl = this.containerEl.createDiv({ cls: 'progress-section hidden' });
    } else {
      this.progressEl.empty();
      this.progressEl.addClass('hidden');
    }

    const progressBar = this.progressEl.createDiv({ cls: 'progress-bar' });
    progressBar.createDiv({ cls: 'progress-fill' });

    this.progressEl.createDiv({ cls: 'progress-text', text: t('PROGRESS_PREPARING') });
  }

  /**
   * Load wiki spaces
   */
  private async loadWikiSpaces() {
    if (!this.client.hasCredential()) {
      return;
    }
    try {
      this.wikiSectionEl.addClass('loading');

      const response = await this.client.getWikiSpaces();
      
      let listContainer = this.wikiSectionEl.querySelector('.wiki-list-container') as HTMLElement;
      if (!listContainer) {
        listContainer = this.wikiSectionEl.createDiv({ cls: 'wiki-list-container' });
      }
      listContainer.empty();

      if (!response.items || response.items.length === 0) {
        listContainer.createEl('div', {
          text: t('NO_WIKI_FOUND'),
          cls: 'wiki-empty',
        });
        return;
      }

      for (const space of response.items) {
        const item = listContainer.createDiv({ cls: 'wiki-item' });
        item.createEl('span', { text: '📁', cls: 'wiki-icon' });
        item.createEl('span', { text: space.name, cls: 'wiki-name' });

        const actions = item.createDiv({ cls: 'wiki-actions' });
        const exportBtn = actions.createEl('button', { text: t('EXPORT_BUTTON'), cls: 'export-btn' });

        exportBtn.onClickEvent((e: MouseEvent) => {
          e.stopPropagation();
          this.exportWikiSpace(space);
        });

        // Click to expand nodes
        item.onClickEvent(() => this.toggleWikiNodes(space.space_id, item));
      }

    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      new Notice(t('NOTICE_LOAD_WIKI_FAILED', { error: errorMsg }));
    } finally {
      this.wikiSectionEl.removeClass('loading');
    }
  }

  /**
   * Toggle wiki nodes display
   */
  private async toggleWikiNodes(spaceId: string, parentEl: HTMLElement) {
    const existingTree = parentEl.querySelector('.doc-tree');

    if (existingTree) {
      existingTree.remove();
      return;
    }

    try {
      const nodes = await this.client.getAllWikiNodes(spaceId);
      const treeEl = parentEl.createDiv({ cls: 'doc-tree' });

      nodes.slice(0, 20).forEach(node => {
        const docItem = treeEl.createDiv({ cls: 'doc-item' });
        docItem.createEl('span', { text: node.obj_type === 'docx' ? '📄' : '📊' });
        docItem.createEl('span', { text: node.title });

        docItem.onClickEvent(() => {
          this.importFromUrl(`https://feishu.cn/wiki/${node.node_id}`);
        });
      });

      if (nodes.length > 20) {
        treeEl.createDiv({
          text: `... and ${nodes.length - 20} more`,
          cls: 'doc-more',
        });
      }
    } catch (error) {
      new Notice(t('NOTICE_LOAD_NODES_FAILED'));
    }
  }

  /**
   * Import document from URL
   */
  private async importFromUrl(url: string) {
    const parsed = parseFeishuUrl(url);
    console.log('[FeishuSync] Parsed URL:', JSON.stringify(parsed));

    if (parsed.type === 'unknown') {
      new Notice(t('NOTICE_INVALID_URL'));
      return;
    }

    this.showProgress(t('IMPORT_SECTION_TITLE'), 0, 100);

    try {
      let documentId = parsed.id;
      let docTitle = '';

      // If wiki URL, get the actual document token
      if (parsed.type === 'wiki') {
        console.log('[FeishuSync] Fetching wiki node info for:', parsed.id);
        const nodeInfo = await this.client.getWikiNode(parsed.id);
        console.log('[FeishuSync] Wiki node info:', JSON.stringify(nodeInfo));
        documentId = nodeInfo.node.obj_token;
        docTitle = nodeInfo.node.title;
      }

      // Get document blocks
      console.log('[FeishuSync] Fetching document blocks for:', documentId);
      const blocks = await this.client.getDocumentBlocks(documentId);
      console.log('[FeishuSync] Got', blocks.items?.length, 'blocks');
      
      // 打印前 3 个 block 的完整结构以便诊断
      if (blocks.items && blocks.items.length > 0) {
        console.log('[FeishuSync] === RAW BLOCKS SAMPLE (first 3) ===');
        blocks.items.slice(0, 3).forEach((b: any, i: number) => {
          console.log(`[FeishuSync] Block ${i}:`, JSON.stringify(b));
        });
      }

      // 飞书 API 返回的 block_type 是数字，需要映射为字符串
      const blockTypeMap: Record<number, string> = {
        1: 'page',
        2: 'text',
        3: 'heading1',
        4: 'heading2',
        5: 'heading3',
        6: 'heading4',
        7: 'heading5',
        8: 'heading6',
        9: 'heading7',
        10: 'heading8',
        11: 'heading9',
        12: 'bullet',
        13: 'ordered',
        14: 'code',
        15: 'quote',
        17: 'todo',
        18: 'bitable',
        19: 'callout',
        20: 'chat_card',
        21: 'diagram',
        22: 'divider',
        23: 'file',
        24: 'grid',
        25: 'grid_column',
        27: 'image',
        28: 'isv',
        29: 'mind_note',
        30: 'sheet',
        31: 'table',
        32: 'table_cell',
        33: 'view',
        34: 'quote_container',
        999: 'undefined',
      };
      
      // 转换 block_type 从数字到字符串
      const normalizedBlocks = blocks.items?.map((block: any) => {
        if (typeof block.block_type === 'number') {
          const typeName = blockTypeMap[block.block_type] || `unknown_${block.block_type}`;
          return { ...block, block_type: typeName };
        }
        return block;
      }) || [];
      
      console.log('[FeishuSync] Normalized block types:', normalizedBlocks.slice(0, 5).map((b: any) => `${b.block_id}: ${b.block_type}`));

      // Get document metadata for title if not from wiki
      if (!docTitle) {
        try {
          const docMeta = await this.client.getDocument(documentId);
          docTitle = docMeta.document?.title || 'Untitled';
        } catch {
          docTitle = documentId;
        }
      }

      // Convert to markdown
      console.log('[FeishuSync] Converting blocks to markdown. Settings -> includeBlockIds:', this.plugin.settings.includeBlockIds);
      const converter = new MarkdownConverter();
      let markdown = converter.convert(normalizedBlocks, {
        includeBlockIds: this.plugin.settings.includeBlockIds,
      });

      // Download images and files
      markdown = await this.downloadAssets(markdown, docTitle);

      // Add frontmatter
      const frontmatter = this.generateFrontmatter(url, docTitle, documentId);
      markdown = frontmatter + markdown;

      // Save file
      const fileName = this.sanitizeFileName(docTitle);
      const folder = this.plugin.settings.defaultSyncFolder;
      const filePath = `${folder}/${fileName}.md`;

      await this.saveFile(filePath, markdown);

      new Notice(t('NOTICE_IMPORT_SUCCESS', { title: docTitle }));
      this.hideProgress();

    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      console.error('[FeishuSync] Import error:', error);
      new Notice(t('NOTICE_IMPORT_FAILED', { error: errorMsg }));
      this.hideProgress();
    }
  }

  /**
   * Download feishu assets (images/files) and replace links
   */
  private async downloadAssets(markdown: string, docTitle: string): Promise<string> {
    const assetRegex = /!?\[([^\]]*)\]\(feishu:\/\/(image|file)\/([a-zA-Z0-9_-]+)\?name=([^)]+)\)/g;
    let match;
    let processedMarkdown = markdown;
    const assetsToDownload: { type: string, token: string, name: string, originalLink: string, isImage: boolean }[] = [];

    // First pass: collect all assets
    while ((match = assetRegex.exec(markdown)) !== null) {
      const [originalLink, alt, type, token, encodedName] = match;
      const name = decodeURIComponent(encodedName);
      assetsToDownload.push({
        type,
        token,
        name,
        originalLink,
        isImage: originalLink.startsWith('!')
      });
    }

    if (assetsToDownload.length === 0) return markdown;

    // Create assets folder
    const assetsFolder = `${this.plugin.settings.defaultSyncFolder}/attachments/${this.sanitizeFileName(docTitle)}`;
    await this.ensureFolderExists(assetsFolder);

    this.showProgress(t('PROGRESS_DOWNLOADING_ASSETS'), 0, assetsToDownload.length);

    for (let i = 0; i < assetsToDownload.length; i++) {
        const asset = assetsToDownload[i];
        try {
            console.log(`[FeishuSync] Downloading ${asset.type}: ${asset.name} (${asset.token})`);
            const buffer = await this.client.downloadImage(asset.token);
            
            // Clean filename
            let fileName = this.sanitizeFileName(asset.name);
            // If image and no extension, add .png
            if (asset.isImage && !fileName.includes('.')) {
                fileName += '.png';
            }
            
            const filePath = `${assetsFolder}/${fileName}`;
            await this.saveBinaryFile(filePath, buffer);
            
            // Replace link in markdown
            // Use Obsidian's wikilink format or standard markdown link
            const obsidianLink = asset.isImage ? `![[${filePath}]]` : `[[${filePath}|${asset.name}]]`;
            processedMarkdown = processedMarkdown.replace(asset.originalLink, obsidianLink);
            
            this.updateProgress(i + 1, assetsToDownload.length);
        } catch (e) {
            console.error(`[FeishuSync] Failed to download asset ${asset.name}:`, e);
        }
    }

    return processedMarkdown;
  }

  /**
   * Save binary file to vault
   */
  private async saveBinaryFile(path: string, data: ArrayBuffer): Promise<void> {
    const file = this.app.vault.getAbstractFileByPath(path);
    if (file) {
      await this.app.vault.modifyBinary(file as any, data);
    } else {
      await this.app.vault.createBinary(path, data);
    }
  }

  /**
   * Export wiki space (Pro feature)
   */
  private async exportWikiSpace(space: WikiSpace) {
    // Check Pro access
    if (!this.plugin.hasProAccess()) {
      new Notice(t('NOTICE_PRO_REQUIRED', { feature: t('NOTICE_BATCH_EXPORT') }));
      return;
    }

    this.showProgress(`Exporting ${space.name}...`, 0, 100);

    try {
      const nodes = await this.client.getAllWikiNodes(space.space_id);
      const folder = `${this.plugin.settings.defaultSyncFolder}/${this.sanitizeFileName(space.name)}`;

      let completed = 0;
      const total = nodes.length;

      for (const node of nodes) {
        try {
          // Skip non-docx types
          if (node.obj_type !== 'docx') continue;

          // Get document content
          const docContent = await this.client.getDocument(node.obj_token);
          const blocks = await this.client.getDocumentBlocks(node.obj_token);

          // Convert to markdown
          const converter = new MarkdownConverter();
          let markdown = converter.convert(blocks.items, {
            includeBlockIds: this.plugin.settings.includeBlockIds,
          });

          // Add frontmatter
          const frontmatter = this.generateFrontmatter(
            `https://feishu.cn/wiki/${node.node_id}`,
            node.title,
            node.obj_token
          );
          markdown = frontmatter + markdown;

          // Save file
          const fileName = this.sanitizeFileName(node.title);
          const filePath = `${folder}/${fileName}.md`;
          await this.saveFile(filePath, markdown);

          completed++;
          this.updateProgress(completed, total);

        } catch (e) {
          console.error(`Failed to export: ${node.title}`, e);
        }
      }

      new Notice(t('NOTICE_EXPORT_SUCCESS', { count: completed, name: space.name }));
      this.hideProgress();

    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      new Notice(t('NOTICE_EXPORT_FAILED', { error: errorMsg }));
      this.hideProgress();
    }
  }

  /**
   * Generate YAML frontmatter
   */
  private generateFrontmatter(url: string, title: string, docId: string): string {
    return `---
feishu_url: ${url}
feishu_id: ${docId}
synced_at: ${new Date().toISOString()}
---

`;
  }

  /**
   * Save file to vault
   */
  private async saveFile(path: string, content: string): Promise<void> {
    // Ensure folder exists
    const folder = path.substring(0, path.lastIndexOf('/'));
    await this.ensureFolderExists(folder);

    // Write file
    const file = this.app.vault.getAbstractFileByPath(path);
    if (file) {
      await this.app.vault.modify(file as any, content);
    } else {
      await this.app.vault.create(path, content);
    }
  }

  /**
   * Ensure folder exists
   */
  private async ensureFolderExists(path: string): Promise<void> {
    const parts = path.split('/');
    let current = '';

    for (const part of parts) {
      current = current ? `${current}/${part}` : part;
      const folder = this.app.vault.getAbstractFileByPath(current);
      if (!folder) {
        await this.app.vault.createFolder(current);
      }
    }
  }

  /**
   * Sanitize file name
   */
  private sanitizeFileName(name: string): string {
    return name.replace(/[\\/:*?"<>|]/g, '_').trim() || 'Untitled';
  }

  /**
   * Show progress bar
   */
  private showProgress(text: string, current: number, total: number) {
    this.progressEl.removeClass('hidden');
    this.updateProgress(current, total);
    const textEl = this.progressEl.querySelector('.progress-text');
    if (textEl) textEl.textContent = text;
  }

  /**
   * Update progress bar
   */
  private updateProgress(current: number, total: number) {
    const percent = total > 0 ? Math.round((current / total) * 100) : 0;
    const fill = this.progressEl.querySelector('.progress-fill') as HTMLElement;
    if (fill) fill.style.width = `${percent}%`;

    const textEl = this.progressEl.querySelector('.progress-text');
    if (textEl) {
      textEl.textContent = `${textEl.textContent?.split(' (')[0]} (${current}/${total})`;
    }
  }

  /**
   * Hide progress bar
   */
  private hideProgress() {
    this.progressEl.addClass('hidden');
  }

  async onClose() {
    // Cleanup
  }
}
