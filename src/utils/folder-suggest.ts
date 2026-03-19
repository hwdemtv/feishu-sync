/**
 * Folder Suggest
 *
 * Autocomplete for folder selection
 */

import { App, TFolder, AbstractInputSuggest } from 'obsidian';

export class FolderSuggest extends AbstractInputSuggest<TFolder> {
  constructor(app: App, protected inputEl: HTMLInputElement) {
    super(app, inputEl);
  }

  getSuggestions(query: string): TFolder[] {
    const folders = this.getAllFolders();
    const lowerQuery = query.toLowerCase();

    return folders.filter(folder =>
      folder.path.toLowerCase().includes(lowerQuery)
    ).slice(0, 10);
  }

  renderSuggestion(folder: TFolder, el: HTMLElement): void {
    el.setText(folder.path);
  }

  selectSuggestion(folder: TFolder, evt: MouseEvent | KeyboardEvent): void {
    this.inputEl.value = folder.path;
    this.inputEl.trigger('input');
    this.close();
  }

  private getAllFolders(): TFolder[] {
    const folders: TFolder[] = [];
    const root = this.app.vault.getRoot();

    const collectFolders = (folder: TFolder) => {
      folders.push(folder);
      for (const child of folder.children) {
        if (child instanceof TFolder) {
          collectFolders(child);
        }
      }
    };

    collectFolders(root);
    return folders;
  }
}
