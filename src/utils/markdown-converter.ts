/**
 * Markdown Converter
 *
 * Converts Feishu blocks to Markdown format
 */

import type { FeishuBlock, TextElement, TextElementStyle } from '../types/feishu-types';

interface ConvertOptions {
  includeBlockIds?: boolean;
  noComments?: boolean; // 新增：强制不输出注释
}

/**
 * Convert Feishu blocks to Markdown
 */
export class MarkdownConverter {
  private blocks: Map<string, FeishuBlock> = new Map();
  private rootBlockId: string = '';

  /**
   * Convert blocks to markdown string
   */
  convert(blocks: FeishuBlock[], options: ConvertOptions = {}): string {
    // Build block index
    this.blocks.clear();
    for (const block of blocks) {
      this.blocks.set(block.block_id, block);
    }

    // Find root block (page type)
    for (const block of blocks) {
      if (block.block_type === 'page') {
        this.rootBlockId = block.block_id;
        break;
      }
    }

    // Render recursively
    return this.renderBlock(this.rootBlockId, options);
  }

  /**
   * Render a single block and its children
   */
  private renderBlock(
    blockId: string,
    options: ConvertOptions,
    depth: number = 0
  ): string {
    const block = this.blocks.get(blockId);
    if (!block) return '';

    let result = '';

    // Add block ID comment
    if (options.includeBlockIds && !options.noComments) {
      result += `<!-- block:${blockId} -->\n`;
    }

    // Render based on type
    switch (block.block_type) {
      case 'page':
        result += this.renderPage(block);
        break;
      case 'text':
        result += this.renderText(block);
        break;
      case 'heading1':
        result += this.renderHeading(block, 1);
        break;
      case 'heading2':
        result += this.renderHeading(block, 2);
        break;
      case 'heading3':
        result += this.renderHeading(block, 3);
        break;
      case 'heading4':
        result += this.renderHeading(block, 4);
        break;
      case 'heading5':
        result += this.renderHeading(block, 5);
        break;
      case 'heading6':
        result += this.renderHeading(block, 6);
        break;
      case 'bullet':
        result += this.renderList(block, '-', depth);
        break;
      case 'ordered':
        result += this.renderList(block, '1.', depth);
        break;
      case 'todo':
        result += this.renderTodo(block, depth);
        break;
      case 'code':
        result += this.renderCode(block);
        break;
      case 'quote':
        result += this.renderQuote(block);
        break;
      case 'divider':
        result += '\n---\n\n';
        break;
      case 'image':
        result += this.renderImage(block);
        break;
      case 'file':
        result += this.renderFile(block);
        break;
      case 'table':
        result += this.renderTable(block, options);
        return result; // RETURN HERE to avoid generic child recursion
      case 'table_cell':
        result += this.renderTableCell(block, options);
        return result; // RETURN HERE to avoid generic child recursion
      case 'callout':
        result += this.renderCallout(block);
        break;
      default:
        // Unknown type, try to render text content
        result += this.renderUnknown(block);
    }

    // Close block ID comment
    if (options.includeBlockIds && !options.noComments) {
      result += `<!-- /block -->\n`;
    }

    // Recursively process children
    if (block.children && block.children.length > 0) {
      for (const childId of block.children) {
        result += this.renderBlock(childId, options, depth + 1);
      }
    }

    return result;
  }

  private renderPage(block: FeishuBlock): string {
    const title = this.extractText(block.page?.elements);
    return `# ${title}\n\n`;
  }

  private renderText(block: FeishuBlock): string {
    const text = this.extractText(block.text?.elements);
    return text ? `${text}\n\n` : '';
  }

  private renderHeading(block: FeishuBlock, level: number): string {
    const blockKey = `heading${level}` as keyof FeishuBlock;
    const elements = (block[blockKey] as any)?.elements;
    const text = this.extractText(elements);
    const prefix = '#'.repeat(level);
    return `${prefix} ${text}\n\n`;
  }

  private renderList(block: FeishuBlock, marker: string, depth: number): string {
    const elements = block.bullet?.elements || block.ordered?.elements;
    const text = this.extractText(elements);
    const indent = '  '.repeat(Math.max(0, depth - 1));
    return `${indent}${marker} ${text}\n`;
  }

  private renderTodo(block: FeishuBlock, depth: number): string {
    const text = this.extractText(block.todo?.elements);
    const checked = block.todo?.style?.done ? 'x' : ' ';
    const indent = '  '.repeat(Math.max(0, depth - 1));
    return `${indent}- [${checked}] ${text}\n`;
  }

  private renderCode(block: FeishuBlock): string {
    const text = this.extractText(block.code?.elements);
    const lang = block.code?.style?.language || '';
    return `\`\`\`${lang}\n${text}\n\`\`\`\n\n`;
  }

  private renderQuote(block: FeishuBlock): string {
    const text = this.extractText(block.quote?.elements);
    const lines = text.split('\n');
    return lines.map(line => `> ${line}`).join('\n') + '\n\n';
  }

  private renderImage(block: FeishuBlock): string {
    const token = block.image?.token;
    const alt = this.extractText(block.image?.elements) || 'image';
    return `![${alt}](feishu://image/${token}?name=${encodeURIComponent(alt)})\n\n`;
  }

  private renderFile(block: FeishuBlock): string {
    const token = block.file?.token;
    const name = block.file?.name || 'file';
    return `[📎 ${name}](feishu://file/${token}?name=${encodeURIComponent(name)})\n\n`;
  }

  private renderTable(block: FeishuBlock, options: ConvertOptions): string {
    const property = block.table?.property;
    const children = block.children;

    if (!children || children.length === 0 || !property) {
      return '';
    }

    const rows = property.row_size;
    const cols = property.column_size;

    let result = '\n';

    // In Feishu Docx v1, children of a table are table_cell blocks.
    // They are usually in order: row0-col0, row0-col1, ..., row1-col0...
    for (let r = 0; r < rows; r++) {
      result += '| ';
      for (let c = 0; c < cols; c++) {
        const cellIndex = r * cols + c;
        const cellId = children[cellIndex];
        if (cellId) {
          // Render cell content - disable comments inside table cells
          const cellContent = this.renderBlock(cellId, { ...options, noComments: true }).trim();
          // Convert multiple newlines to <br> for table compatibility
          result += cellContent.replace(/\n\n+/g, '<br>').replace(/\n/g, '<br>');
        } else {
          result += ' ';
        }
        if (c < cols - 1) result += ' | ';
      }
      result += ' |\n';

      // Add separator after header row
      if (r === 0) {
        result += '| ';
        for (let c = 0; c < cols; c++) {
          result += '---';
          if (c < cols - 1) result += ' | ';
        }
        result += ' |\n';
      }
    }

    return result + '\n';
  }

  private renderTableCell(block: FeishuBlock, options: ConvertOptions): string {
    let result = '';
    if (block.children && block.children.length > 0) {
      for (const childId of block.children) {
        result += this.renderBlock(childId, options);
      }
    }
    return result;
  }

  private renderCallout(block: FeishuBlock): string {
    const text = this.extractText(block.callout?.elements);
    const emoji = block.callout?.style?.icon || '💡';
    return `> ${emoji} ${text}\n\n`;
  }

  private renderUnknown(block: FeishuBlock): string {
    // Try to extract any text content
    const keys = Object.keys(block);
    for (const key of keys) {
      if (key !== 'block_id' && key !== 'block_type' && key !== 'parent_id' && key !== 'children') {
        const value = block[key];
        if (value && typeof value === 'object' && (value as any).elements) {
          const text = this.extractText((value as any).elements);
          if (text) return `${text}\n\n`;
        }
      }
    }
    return '';
  }

  /**
   * Extract text content with formatting
   */
  private extractText(elements?: TextElement[]): string {
    if (!elements || !Array.isArray(elements)) return '';

    return elements
      .map((el: TextElement) => {
        if (el.text_run) {
          let text = el.text_run.content || '';

          // Apply text styles
          const style = el.text_run.text_element_style;
          if (style) {
            text = this.applyTextStyle(text, style);
          }

          return text;
        }

        if (el.mention_doc) {
          // Mention doc link
          return `[${el.mention_doc.title}](https://feishu.cn/${el.mention_doc.obj_type}/${el.mention_doc.token})`;
        }

        if (el.equation) {
          // LaTeX equation
          return `$${el.equation.content}$`;
        }

        return '';
      })
      .join('');
  }

  /**
   * Apply text style (bold, italic, etc.)
   */
  private applyTextStyle(text: string, style: TextElementStyle): string {
    let result = text;

    // Link (should be applied first)
    if (style.link?.url) {
      result = `[${result}](${style.link.url})`;
    }

    // Bold
    if (style.bold) {
      result = `**${result}**`;
    }

    // Italic
    if (style.italic) {
      result = `*${result}*`;
    }

    // Strikethrough
    if (style.strike_through) {
      result = `~~${result}~~`;
    }

    // Inline code
    if (style.inline_code) {
      result = `\`${result}\``;
    }

    // Underline (not supported in standard Markdown, use HTML)
    if (style.underline) {
      result = `<u>${result}</u>`;
    }

    return result;
  }
}
