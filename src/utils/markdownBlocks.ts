export type BlockType =
  | 'paragraph'
  | 'h1'
  | 'h2'
  | 'h3'
  | 'bullet'
  | 'numbered'
  | 'todo'
  | 'quote'
  | 'code'
  | 'divider';

export interface EditorBlock {
  id: string;
  type: BlockType;
  content: string;
  checked?: boolean;
  language?: string;
}

let blockCounter = 0;
export function createBlockId(): string {
  blockCounter += 1;
  return `blk-${Date.now().toString(36)}-${blockCounter.toString(36)}`;
}

export function createBlock(
  type: BlockType = 'paragraph',
  content = '',
  extra?: Partial<Pick<EditorBlock, 'checked' | 'language'>>
): EditorBlock {
  return {
    id: createBlockId(),
    type,
    content,
    checked: extra?.checked,
    language: extra?.language,
  };
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function isSafeHref(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('#') || trimmed.startsWith('/')) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:' || parsed.protocol === 'mailto:';
  } catch {
    return false;
  }
}

/**
 * Converts inline Markdown (**bold**, *italic*, `code`, ~~strike~~, [label](url))
 * to sanitized HTML for contentEditable block rendering.
 */
export function inlineMarkdownToHtml(markdown: string): string {
  if (!markdown) return '';

  // Extract inline code spans first so inner markdown characters are preserved literally
  const codeTokens: string[] = [];
  let text = markdown.replace(/`([^`\n]+)`/g, (_, code) => {
    const idx = codeTokens.length;
    codeTokens.push(`<code class="ot-inline-code">${escapeHtml(code)}</code>`);
    return `\uE000CODE${idx}\uE001`;
  });

  // Extract links before escaping/formatting
  const linkTokens: string[] = [];
  text = text.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, label, url) => {
    const idx = linkTokens.length;
    if (isSafeHref(url)) {
      linkTokens.push(
        `<a href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer" class="ot-inline-link">${escapeHtml(label)}</a>`
      );
    } else {
      linkTokens.push(escapeHtml(label));
    }
    return `\uE000LINK${idx}\uE001`;
  });

  let html = escapeHtml(text);

  // Bold (**...** or __...__)
  html = html.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  html = html.replace(/__([^_]+)__/g, '<strong>$1</strong>');

  // Strikethrough (~~...~~)
  html = html.replace(/~~([^~]+)~~/g, '<s>$1</s>');

  // Italic (*...* or _..._)
  html = html.replace(/(?<!\*)\*([^*\n]+)\*(?!\*)/g, '<em>$1</em>');
  html = html.replace(/(?<!_)_([^_\n]+)_(?!_)/g, '<em>$1</em>');

  // Preserve soft line breaks inside a block
  html = html.replace(/\n/g, '<br>');

  // Restore link & inline code tokens
  html = html.replace(/\uE000LINK(\d+)\uE001/g, (_, i) => linkTokens[Number(i)] || '');
  html = html.replace(/\uE000CODE(\d+)\uE001/g, (_, i) => codeTokens[Number(i)] || '');

  return html;
}

/**
 * Serializes a contentEditable element's DOM back into clean inline Markdown.
 */
export function domElementToInlineMarkdown(root: HTMLElement): string {
  const walk = (node: Node): string => {
    if (node.nodeType === Node.TEXT_NODE) {
      return (node.textContent || '').replace(/\u00A0/g, ' ');
    }
    if (node.nodeType !== Node.ELEMENT_NODE) {
      return '';
    }

    const el = node as HTMLElement;
    const tag = el.tagName.toUpperCase();

    if (tag === 'BR') {
      return '\n';
    }

    let inner = '';
    el.childNodes.forEach((child) => {
      inner += walk(child);
    });

    if (tag === 'CODE') {
      return inner ? `\`${inner.replace(/`/g, '')}\`` : '';
    }
    if (tag === 'STRONG' || tag === 'B') {
      return inner ? `**${inner}**` : '';
    }
    if (tag === 'EM' || tag === 'I') {
      return inner ? `*${inner}*` : '';
    }
    if (tag === 'S' || tag === 'DEL' || tag === 'STRIKE') {
      return inner ? `~~${inner}~~` : '';
    }
    if (tag === 'A') {
      const href = el.getAttribute('href') || '';
      return href ? `[${inner || href}](${href})` : inner;
    }
    if (tag === 'DIV' || tag === 'P') {
      return inner ? `\n${inner}` : '';
    }

    // Check inline styles created by browser execCommand in some engines
    const fontWeight = el.style?.fontWeight;
    if (fontWeight === 'bold' || Number(fontWeight) >= 600) {
      inner = inner ? `**${inner}**` : '';
    }
    if (el.style?.fontStyle === 'italic') {
      inner = inner ? `*${inner}*` : '';
    }
    if (el.style?.textDecorationLine?.includes('line-through')) {
      inner = inner ? `~~${inner}~~` : '';
    }

    return inner;
  };

  let out = '';
  root.childNodes.forEach((child) => {
    out += walk(child);
  });

  // Clean trailing browser-inserted newline/BR artifacts
  return out.replace(/^\n+/, '').replace(/\n+$/, '');
}

/**
 * Parses a Markdown document string into an array of EditorBlocks.
 */
export function parseMarkdownToBlocks(markdown: string): EditorBlock[] {
  const normalized = (markdown || '').replace(/\r\n/g, '\n');
  if (!normalized.trim()) {
    return [createBlock('paragraph', '')];
  }

  const lines = normalized.split('\n');
  const blocks: EditorBlock[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    // Fenced code block
    const fenceMatch = line.match(/^```(\S*)\s*$/);
    if (fenceMatch) {
      const language = fenceMatch[1] || '';
      const codeLines: string[] = [];
      i += 1;
      while (i < lines.length && !lines[i].match(/^```\s*$/)) {
        codeLines.push(lines[i]);
        i += 1;
      }
      if (i < lines.length) i += 1; // skip closing ```
      blocks.push(createBlock('code', codeLines.join('\n'), { language }));
      continue;
    }

    // Blank line separator
    if (!line.trim()) {
      i += 1;
      continue;
    }

    // Horizontal divider
    if (/^(?:---|\*\*\*|___)\s*$/.test(line.trim())) {
      blocks.push(createBlock('divider', ''));
      i += 1;
      continue;
    }

    // Headings
    const h3 = line.match(/^###\s+(.*)$/);
    if (h3) {
      blocks.push(createBlock('h3', h3[1]));
      i += 1;
      continue;
    }
    const h2 = line.match(/^##\s+(.*)$/);
    if (h2) {
      blocks.push(createBlock('h2', h2[1]));
      i += 1;
      continue;
    }
    const h1 = line.match(/^#\s+(.*)$/);
    if (h1) {
      blocks.push(createBlock('h1', h1[1]));
      i += 1;
      continue;
    }

    // To-do item (- [ ] or - [x] or * [ ])
    const todo = line.match(/^(?:[-*]|\d+\.)\s+\[([ xX])\]\s*(.*)$/);
    if (todo) {
      blocks.push(
        createBlock('todo', todo[2], {
          checked: todo[1].toLowerCase() === 'x',
        })
      );
      i += 1;
      continue;
    }

    // Bulleted list
    const bullet = line.match(/^[-*+]\s+(.*)$/);
    if (bullet) {
      blocks.push(createBlock('bullet', bullet[1]));
      i += 1;
      continue;
    }

    // Numbered list
    const numbered = line.match(/^\d+\.\s+(.*)$/);
    if (numbered) {
      blocks.push(createBlock('numbered', numbered[1]));
      i += 1;
      continue;
    }

    // Blockquote (group consecutive > lines)
    if (/^>\s?/.test(line)) {
      const quoteLines: string[] = [];
      while (i < lines.length && /^>\s?/.test(lines[i])) {
        quoteLines.push(lines[i].replace(/^>\s?/, ''));
        i += 1;
      }
      blocks.push(createBlock('quote', quoteLines.join('\n')));
      continue;
    }

    // Paragraph (gather contiguous non-special, non-empty lines)
    const paraLines: string[] = [line];
    i += 1;
    while (
      i < lines.length &&
      lines[i].trim() !== '' &&
      !/^(?:```|#{1,3}\s+|[-*+]\s+|\d+\.\s+|>\s?|(?:---|\*\*\*|___)\s*$)/.test(lines[i])
    ) {
      paraLines.push(lines[i]);
      i += 1;
    }
    blocks.push(createBlock('paragraph', paraLines.join('\n')));
  }

  return blocks.length > 0 ? blocks : [createBlock('paragraph', '')];
}

function isListType(type: BlockType): boolean {
  return type === 'bullet' || type === 'numbered' || type === 'todo';
}

/**
 * Serializes EditorBlocks back to clean, portable Markdown.
 */
export function serializeBlocksToMarkdown(blocks: EditorBlock[]): string {
  if (blocks.length === 0) return '';

  const chunks: string[] = [];
  let numberedCounter = 0;

  for (let idx = 0; idx < blocks.length; idx += 1) {
    const block = blocks[idx];
    const prev = idx > 0 ? blocks[idx - 1] : null;

    if (block.type === 'numbered') {
      numberedCounter = prev?.type === 'numbered' ? numberedCounter + 1 : 1;
    } else {
      numberedCounter = 0;
    }

    let lineText = '';
    switch (block.type) {
      case 'h1':
        lineText = `# ${block.content}`;
        break;
      case 'h2':
        lineText = `## ${block.content}`;
        break;
      case 'h3':
        lineText = `### ${block.content}`;
        break;
      case 'bullet':
        lineText = `- ${block.content}`;
        break;
      case 'numbered':
        lineText = `${numberedCounter}. ${block.content}`;
        break;
      case 'todo':
        lineText = `- [${block.checked ? 'x' : ' '}] ${block.content}`;
        break;
      case 'quote':
        lineText = block.content
          .split('\n')
          .map((l) => `> ${l}`)
          .join('\n');
        break;
      case 'code':
        lineText = `\`\`\`${block.language || ''}\n${block.content}\n\`\`\``;
        break;
      case 'divider':
        lineText = '---';
        break;
      case 'paragraph':
      default:
        lineText = block.content;
        break;
    }

    if (idx === 0) {
      chunks.push(lineText);
    } else if (prev && isListType(prev.type) && prev.type === block.type) {
      // Keep consecutive list items tight
      chunks.push(`\n${lineText}`);
    } else {
      chunks.push(`\n\n${lineText}`);
    }
  }

  return chunks.join('').replace(/^\n+|\n+$/g, '');
}
