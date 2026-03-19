import { describe, it, expect } from 'vitest';
import { MarkdownConverter } from './markdown-converter';
import type { FeishuBlock } from '../types/feishu-types';

describe('MarkdownConverter', () => {
  const converter = new MarkdownConverter();

  it('should convert simple text block', () => {
    const blocks: FeishuBlock[] = [
      {
        block_id: 'page_id',
        block_type: 'page',
        parent_id: '',
        children: ['text_id'],
        page: { elements: [{ text_run: { content: 'Page Title' } }] }
      },
      {
        block_id: 'text_id',
        block_type: 'text',
        parent_id: 'page_id',
        children: [],
        text: { elements: [{ text_run: { content: 'Hello World' } }] }
      }
    ];

    const result = converter.convert(blocks);
    expect(result).toContain('# Page Title');
    expect(result).toContain('Hello World');
  });

  it('should convert headings', () => {
    const blocks: FeishuBlock[] = [
      {
        block_id: 'page_id',
        block_type: 'page',
        parent_id: '',
        children: ['h1_id', 'h2_id'],
        page: { elements: [{ text_run: { content: 'Title' } }] }
      },
      {
        block_id: 'h1_id',
        block_type: 'heading1',
        parent_id: 'page_id',
        children: [],
        heading1: { elements: [{ text_run: { content: 'Heading 1' } }] }
      },
      {
        block_id: 'h2_id',
        block_type: 'heading2',
        parent_id: 'page_id',
        children: [],
        heading2: { elements: [{ text_run: { content: 'Heading 2' } }] }
      }
    ];

    const result = converter.convert(blocks);
    expect(result).toContain('# Heading 1');
    expect(result).toContain('## Heading 2');
  });

  it('should convert lists', () => {
    const blocks: FeishuBlock[] = [
      {
        block_id: 'page_id',
        block_type: 'page',
        parent_id: '',
        children: ['b1_id', 'o1_id'],
        page: { elements: [{ text_run: { content: 'Lists' } }] }
      },
      {
        block_id: 'b1_id',
        block_type: 'bullet',
        parent_id: 'page_id',
        children: [],
        bullet: { elements: [{ text_run: { content: 'Bullet Item' } }] }
      },
      {
        block_id: 'o1_id',
        block_type: 'ordered',
        parent_id: 'page_id',
        children: [],
        ordered: { elements: [{ text_run: { content: 'Ordered Item' } }] }
      }
    ];

    const result = converter.convert(blocks);
    expect(result).toContain('- Bullet Item');
    expect(result).toContain('1. Ordered Item');
  });

  it('should apply styles', () => {
    const blocks: FeishuBlock[] = [
      {
        block_id: 'page_id',
        block_type: 'page',
        parent_id: '',
        children: ['text_id'],
        page: { elements: [] }
      },
      {
        block_id: 'text_id',
        block_type: 'text',
        parent_id: 'page_id',
        children: [],
        text: {
          elements: [
            { text_run: { content: 'Bold', text_element_style: { bold: true } } },
            { text_run: { content: ' Italic', text_element_style: { italic: true } } },
            { text_run: { content: ' Link', text_element_style: { link: { url: 'https://google.com' } } } }
          ]
        }
      }
    ];

    const result = converter.convert(blocks);
    expect(result).toContain('**Bold**');
    expect(result).toContain('* Italic*');
    expect(result).toContain('[ Link](https://google.com)');
  });
});
