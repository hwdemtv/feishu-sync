/**
 * Feishu API Types
 */

/** 飞书文档 Block 类型 */
export type FeishuBlockType =
  | 'page' | 'text' | 'heading1' | 'heading2' | 'heading3'
  | 'heading4' | 'heading5' | 'heading6'
  | 'bullet' | 'ordered' | 'todo' | 'code' | 'quote'
  | 'table' | 'table_cell' | 'image' | 'file' | 'divider'
  | 'callout' | 'synced_block' | 'iframe' | 'chart'
  | 'board' | 'quote_container' | 'isv';

/** 飞书文档 Block */
export interface FeishuBlock {
  block_id: string;
  block_type: FeishuBlockType;
  parent_id: string;
  children: string[];
  page?: PageBlock;
  text?: TextBlock;
  heading1?: HeadingBlock;
  heading2?: HeadingBlock;
  heading3?: HeadingBlock;
  heading4?: HeadingBlock;
  heading5?: HeadingBlock;
  heading6?: HeadingBlock;
  bullet?: ListBlock;
  ordered?: ListBlock;
  todo?: TodoBlock;
  code?: CodeBlock;
  quote?: TextBlock;
  image?: ImageBlock;
  table?: TableBlock;
  file?: FileBlock;
  divider?: object;
  callout?: CalloutBlock;
  [key: string]: any;
}

/** 页面 Block */
export interface PageBlock {
  elements: TextElement[];
}

/** 文本 Block */
export interface TextBlock {
  elements: TextElement[];
  style?: TextStyle;
}

/** 标题 Block */
export interface HeadingBlock {
  elements: TextElement[];
}

/** 列表 Block */
export interface ListBlock {
  elements: TextElement[];
}

/** Todo Block */
export interface TodoBlock {
  elements: TextElement[];
  style?: {
    done?: boolean;
  };
}

/** 代码 Block */
export interface CodeBlock {
  elements: TextElement[];
  style?: {
    language?: string;
    wrap?: boolean;
  };
}

/** 图片 Block */
export interface ImageBlock {
  token: string;
  elements?: TextElement[];
  width?: number;
  height?: number;
}

/** 文件 Block */
export interface FileBlock {
  token: string;
  name: string;
  type: string;
}

/** 表格 Block */
export interface TableBlock {
  cells: TableCell[][];
  property?: {
    row_size: number;
    column_size: number;
  };
}

/** 表格单元格 */
export interface TableCell {
  elements?: TextElement[];
}

/** Callout Block */
export interface CalloutBlock {
  elements: TextElement[];
  style?: {
    icon?: string;
  };
}

/** 文本元素 */
export interface TextElement {
  text_run?: {
    content: string;
    text_element_style?: TextElementStyle;
  };
  mention_doc?: {
    token: string;
    obj_type: string;
    title: string;
  };
  equation?: {
    content: string;
  };
}

/** 文本样式 */
export interface TextElementStyle {
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  strike_through?: boolean;
  inline_code?: boolean;
  link?: {
    url: string;
  };
}

/** 文本块样式 */
export interface TextStyle {
  align?: 'left' | 'center' | 'right';
}

/** 文档内容响应 */
export interface DocxContent {
  document: {
    document_id: string;
    title: string;
    revision_id: string;
  };
  blocks: FeishuBlock[];
}

/** 知识库节点 */
export interface WikiNode {
  node_id: string;
  obj_type: 'docx' | 'wiki' | 'sheet' | 'bitable' | 'file';
  obj_token: string;
  parent_node_id: string;
  title: string;
  has_child?: boolean;
  children?: WikiNode[];
}

/** 知识库空间 */
export interface WikiSpace {
  space_id: string;
  name: string;
  description: string;
  create_time?: string;
}

/** 云空间文件 */
export interface DriveFile {
  token: string;
  name: string;
  type: 'docx' | 'sheet' | 'bitable' | 'file' | 'folder';
  parent_token: string;
  create_time: string;
  modify_time: string;
}

/** API 响应基础结构 */
export interface FeishuAPIResponse<T> {
  code: number;
  msg: string;
  data: T;
}
