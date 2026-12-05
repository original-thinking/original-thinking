import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import {
  Minimize2, Sparkles, Brain, Bold, Italic,
  Strikethrough, Code, Link2, Heading1, Heading2, Heading3, List,
  ListOrdered, CheckSquare, Quote, Minus, FileCode2, Type,
  Copy, Check, Clock, MapPin, HardDrive, Maximize, AlignCenter, RotateCcw
} from 'lucide-react';
import { PostData } from '../types';
import { formatOriginTimestamp } from '../utils/formatters';
import {
  BlockType,
  EditorBlock,
  createBlock,
  parseMarkdownToBlocks,
  serializeBlocksToMarkdown,
  inlineMarkdownToHtml,
  domElementToInlineMarkdown,
} from '../utils/markdownBlocks';

export type ExpandedPane = 'polished' | 'raw';

interface FullScreenMarkdownEditorProps {
  pane: ExpandedPane;
  post: PostData;
  onChange: (updated: Partial<PostData>) => void;
  onSwitchPane: (pane: ExpandedPane) => void;
  onClose: () => void;
}

interface SlashCommandOption {
  type: BlockType;
  label: string;
  description: string;
  shortcut: string;
  keywords: string;
  icon: React.FC<{ className?: string }>;
}

const SLASH_COMMANDS: SlashCommandOption[] = [
  {
    type: 'paragraph',
    label: 'Text',
    description: 'Plain paragraph block',
    shortcut: 'Text',
    keywords: 'paragraph text p plain',
    icon: Type,
  },
  {
    type: 'h1',
    label: 'Heading 1',
    description: 'Large section heading',
    shortcut: '#',
    keywords: 'h1 heading1 title large',
    icon: Heading1,
  },
  {
    type: 'h2',
    label: 'Heading 2',
    description: 'Medium section heading',
    shortcut: '##',
    keywords: 'h2 heading2 subtitle medium',
    icon: Heading2,
  },
  {
    type: 'h3',
    label: 'Heading 3',
    description: 'Small subsection heading',
    shortcut: '###',
    keywords: 'h3 heading3 small',
    icon: Heading3,
  },
  {
    type: 'bullet',
    label: 'Bulleted list',
    description: 'Simple unordered list',
    shortcut: '-',
    keywords: 'bullet list ul unordered',
    icon: List,
  },
  {
    type: 'numbered',
    label: 'Numbered list',
    description: 'Ordered step-by-step list',
    shortcut: '1.',
    keywords: 'numbered list ol ordered',
    icon: ListOrdered,
  },
  {
    type: 'todo',
    label: 'To-do list',
    description: 'Track tasks with checkboxes',
    shortcut: '[]',
    keywords: 'todo task checkbox check',
    icon: CheckSquare,
  },
  {
    type: 'quote',
    label: 'Quote',
    description: 'Highlight an idea or excerpt',
    shortcut: '>',
    keywords: 'quote blockquote callout',
    icon: Quote,
  },
  {
    type: 'code',
    label: 'Code block',
    description: 'Monospace snippet with language',
    shortcut: '```',
    keywords: 'code snippet pre fence',
    icon: FileCode2,
  },
  {
    type: 'divider',
    label: 'Divider',
    description: 'Visually separate sections',
    shortcut: '---',
    keywords: 'divider hr line separator',
    icon: Minus,
  },
];

function isCaretAtStart(el: HTMLElement): boolean {
  const sel = window.getSelection();
  if (!sel || sel.rangeCount === 0 || !sel.isCollapsed) return false;
  const range = sel.getRangeAt(0);
  if (!el.contains(range.startContainer)) return false;

  const preRange = document.createRange();
  preRange.selectNodeContents(el);
  preRange.setEnd(range.startContainer, range.startOffset);
  return preRange.toString().length === 0;
}

function isCaretAtEnd(el: HTMLElement): boolean {
  const sel = window.getSelection();
  if (!sel || sel.rangeCount === 0 || !sel.isCollapsed) return false;
  const range = sel.getRangeAt(0);
  if (!el.contains(range.endContainer)) return false;

  const postRange = document.createRange();
  postRange.selectNodeContents(el);
  postRange.setStart(range.endContainer, range.endOffset);
  return postRange.toString().length === 0;
}

function placeCaret(el: HTMLElement, atStart: boolean) {
  el.focus();
  const sel = window.getSelection();
  if (!sel) return;
  const range = document.createRange();
  range.selectNodeContents(el);
  range.collapse(atStart);
  sel.removeAllRanges();
  sel.addRange(range);
}

interface RichTextBlockProps {
  block: EditorBlock;
  index: number;
  numberedIndex: number;
  isFocused: boolean;
  isRawPane: boolean;
  registerRef: (id: string, el: HTMLElement | null) => void;
  onFocusBlock: (id: string) => void;
  onUpdateContent: (id: string, content: string) => void;
  onConvertBlock: (id: string, type: BlockType, newContent?: string, extra?: Partial<EditorBlock>) => void;
  onEnterKey: (id: string, splitBefore: string, splitAfter: string) => void;
  onBackspaceKey: (id: string, atStart: boolean) => void;
  onNavigateArrow: (id: string, direction: 'up' | 'down') => void;
  onPasteMultiLine: (id: string, pastedText: string) => void;
  onSlashQueryChange: (id: string | null, query: string, rect?: DOMRect) => void;
  onSlashKeyControl: (e: React.KeyboardEvent) => boolean;
}

const RichTextBlockInput: React.FC<RichTextBlockProps> = ({
  block,
  index,
  numberedIndex,
  isFocused,
  isRawPane,
  registerRef,
  onFocusBlock,
  onUpdateContent,
  onConvertBlock,
  onEnterKey,
  onBackspaceKey,
  onNavigateArrow,
  onPasteMultiLine,
  onSlashQueryChange,
  onSlashKeyControl,
}) => {
  const elRef = useRef<HTMLDivElement | null>(null);
  const lastMarkdownRef = useRef<string>(block.content);

  // Sync DOM only when content changes externally (mount, slash convert, undo/redo, pane switch)
  useEffect(() => {
    const el = elRef.current;
    if (!el) return;
    if (block.content !== lastMarkdownRef.current || el.innerHTML === '' && block.content !== '') {
      el.innerHTML = inlineMarkdownToHtml(block.content);
      lastMarkdownRef.current = block.content;
    }
  }, [block.content, block.id]);

  // Initial mount hydration
  useEffect(() => {
    const el = elRef.current;
    if (!el) return;
    el.innerHTML = inlineMarkdownToHtml(block.content);
    lastMarkdownRef.current = block.content;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [block.id]);

  const setCombinedRef = (node: HTMLDivElement | null) => {
    elRef.current = node;
    registerRef(block.id, node);
  };

  const applyInlineFormat = (format: 'bold' | 'italic' | 'strike' | 'code') => {
    const el = elRef.current;
    if (!el) return;
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0) return;

    if (format === 'bold') {
      document.execCommand('bold');
    } else if (format === 'italic') {
      document.execCommand('italic');
    } else if (format === 'strike') {
      document.execCommand('strikeThrough');
    } else if (format === 'code') {
      const range = sel.getRangeAt(0);
      if (!sel.isCollapsed && el.contains(range.commonAncestorContainer)) {
        const parentCode =
          range.commonAncestorContainer.nodeType === Node.ELEMENT_NODE
            ? (range.commonAncestorContainer as HTMLElement).closest('code')
            : range.commonAncestorContainer.parentElement?.closest('code');

        if (parentCode && el.contains(parentCode)) {
          const textNode = document.createTextNode(parentCode.textContent || '');
          parentCode.replaceWith(textNode);
        } else {
          const codeEl = document.createElement('code');
          codeEl.className = 'ot-inline-code';
          codeEl.textContent = range.toString();
          range.deleteContents();
          range.insertNode(codeEl);
          const newRange = document.createRange();
          newRange.selectNodeContents(codeEl);
          sel.removeAllRanges();
          sel.addRange(newRange);
        }
      }
    }

    const md = domElementToInlineMarkdown(el);
    lastMarkdownRef.current = md;
    onUpdateContent(block.id, md);
  };

  const handleInput = () => {
    const el = elRef.current;
    if (!el) return;

    const plainText = (el.innerText || '').replace(/\u00A0/g, ' ').replace(/\n$/, '');

    // Markdown Auto-Shortcuts on paragraph blocks
    if (block.type === 'paragraph') {
      if (plainText === '---' || plainText === '***') {
        lastMarkdownRef.current = '';
        el.innerHTML = '';
        onConvertBlock(block.id, 'divider', '');
        return;
      }
      if (plainText === '```') {
        lastMarkdownRef.current = '';
        el.innerHTML = '';
        onConvertBlock(block.id, 'code', '', { language: '' });
        return;
      }
      const shortcuts: Array<{ re: RegExp; type: BlockType; checked?: boolean }> = [
        { re: /^###\s(.*)$/, type: 'h3' },
        { re: /^##\s(.*)$/, type: 'h2' },
        { re: /^#\s(.*)$/, type: 'h1' },
        { re: /^(?:\[\s?\]|-\s\[\s?\])\s(.*)$/, type: 'todo', checked: false },
        { re: /^(?:\[[xX]\]|-\s\[[xX]\])\s(.*)$/, type: 'todo', checked: true },
        { re: /^[-*+]\s(.*)$/, type: 'bullet' },
        { re: /^1\.\s(.*)$/, type: 'numbered' },
        { re: /^>\s(.*)$/, type: 'quote' },
      ];
      for (const sc of shortcuts) {
        const match = plainText.match(sc.re);
        if (match) {
          const rest = match[1] || '';
          lastMarkdownRef.current = rest;
          el.innerHTML = inlineMarkdownToHtml(rest);
          placeCaret(el, false);
          onConvertBlock(block.id, sc.type, rest, sc.checked !== undefined ? { checked: sc.checked } : undefined);
          onSlashQueryChange(null, '');
          return;
        }
      }
    }

    const md = domElementToInlineMarkdown(el);
    lastMarkdownRef.current = md;
    onUpdateContent(block.id, md);

    // Slash Command detection when block starts with "/"
    if (plainText.startsWith('/') && !plainText.includes('\n') && plainText.length <= 24) {
      const rect = el.getBoundingClientRect();
      onSlashQueryChange(block.id, plainText.slice(1), rect);
    } else {
      onSlashQueryChange(null, '');
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    // Allow Slash Menu to handle Up/Down/Enter/Escape first
    if (onSlashKeyControl(e)) {
      return;
    }

    const el = elRef.current;
    if (!el) return;

    // Inline formatting shortcuts
    if ((e.metaKey || e.ctrlKey) && !e.altKey) {
      const k = e.key.toLowerCase();
      if (k === 'b') {
        e.preventDefault();
        applyInlineFormat('bold');
        return;
      }
      if (k === 'i') {
        e.preventDefault();
        applyInlineFormat('italic');
        return;
      }
      if (k === 'e') {
        e.preventDefault();
        applyInlineFormat('code');
        return;
      }
      if (k === 's' && e.shiftKey) {
        e.preventDefault();
        applyInlineFormat('strike');
        return;
      }
    }

    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      const sel = window.getSelection();
      if (!sel || sel.rangeCount === 0) {
        onEnterKey(block.id, block.content, '');
        return;
      }
      const range = sel.getRangeAt(0);
      const beforeRange = document.createRange();
      beforeRange.selectNodeContents(el);
      beforeRange.setEnd(range.startContainer, range.startOffset);

      const afterRange = document.createRange();
      afterRange.selectNodeContents(el);
      afterRange.setStart(range.endContainer, range.endOffset);

      const tempBefore = document.createElement('div');
      tempBefore.appendChild(beforeRange.cloneContents());
      const tempAfter = document.createElement('div');
      tempAfter.appendChild(afterRange.cloneContents());

      const beforeMd = domElementToInlineMarkdown(tempBefore);
      const afterMd = domElementToInlineMarkdown(tempAfter);
      onEnterKey(block.id, beforeMd, afterMd);
      return;
    }

    if (e.key === 'Backspace') {
      const atStart = isCaretAtStart(el);
      const isEmpty = block.content === '';
      if (atStart || isEmpty) {
        e.preventDefault();
        onBackspaceKey(block.id, atStart);
        return;
      }
    }

    if (e.key === 'ArrowUp' && isCaretAtStart(el)) {
      e.preventDefault();
      onNavigateArrow(block.id, 'up');
      return;
    }

    if (e.key === 'ArrowDown' && isCaretAtEnd(el)) {
      e.preventDefault();
      onNavigateArrow(block.id, 'down');
      return;
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLDivElement>) => {
    const pasted = e.clipboardData.getData('text/plain');
    if (pasted && pasted.includes('\n')) {
      e.preventDefault();
      onPasteMultiLine(block.id, pasted);
    }
  };

  const baseTypography: Record<BlockType, string> = {
    h1: 'text-3xl sm:text-4xl font-extrabold tracking-tight text-stone-900 leading-tight pt-4 pb-1',
    h2: 'text-2xl sm:text-[26px] font-bold tracking-tight text-stone-900 leading-snug pt-3 pb-0.5',
    h3: 'text-lg sm:text-xl font-bold text-stone-800 leading-snug pt-2',
    quote: `text-base sm:text-[17px] italic leading-[1.75] text-stone-700 border-l-4 pl-4 py-1 ${
      isRawPane ? 'border-amber-500 bg-amber-100/30 rounded-r-lg' : 'border-teal-700 bg-teal-50/40 rounded-r-lg'
    }`,
    bullet: 'text-base sm:text-[17px] leading-[1.75] text-stone-800',
    numbered: 'text-base sm:text-[17px] leading-[1.75] text-stone-800',
    todo: `text-base sm:text-[17px] leading-[1.75] ${
      block.checked ? 'line-through text-stone-400' : 'text-stone-800'
    }`,
    paragraph: `text-base sm:text-[17px] leading-[1.75] ${isRawPane ? 'font-mono text-stone-800' : 'text-stone-800'}`,
    code: '',
    divider: '',
  };

  const placeholderText =
    block.type === 'h1'
      ? 'Heading 1'
      : block.type === 'h2'
      ? 'Heading 2'
      : block.type === 'h3'
      ? 'Heading 3'
      : block.type === 'quote'
      ? 'Empty quote...'
      : block.type === 'todo'
      ? 'To-do item'
      : block.type === 'bullet' || block.type === 'numbered'
      ? 'List item'
      : isFocused || index === 0
      ? "Type '/' for commands, or write Markdown..."
      : '';

  return (
    <div className="flex items-start gap-2.5 flex-1 min-w-0">
      {block.type === 'bullet' && (
        <span
          className="mt-[10px] w-1.5 h-1.5 rounded-full bg-stone-700 shrink-0 select-none"
          aria-hidden="true"
        />
      )}

      {block.type === 'numbered' && (
        <span
          className="mt-[2px] min-w-[20px] text-sm font-mono font-semibold text-stone-500 shrink-0 select-none"
          aria-hidden="true"
        >
          {numberedIndex}.
        </span>
      )}

      {block.type === 'todo' && (
        <button
          type="button"
          onClick={() =>
            onConvertBlock(block.id, 'todo', block.content, { checked: !block.checked })
          }
          aria-label={block.checked ? 'Mark to-do incomplete' : 'Mark to-do complete'}
          className={`mt-[4px] w-4 h-4 rounded border flex items-center justify-center shrink-0 transition ${
            block.checked
              ? isRawPane
                ? 'bg-amber-600 border-amber-600 text-white'
                : 'bg-teal-700 border-teal-700 text-white'
              : 'bg-white border-stone-400 hover:border-stone-700'
          }`}
        >
          {block.checked && <Check className="w-3 h-3" aria-hidden="true" />}
        </button>
      )}

      <div className="relative flex-1 min-w-0">
        {!block.content && placeholderText && (
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute inset-x-0 top-0 select-none text-stone-400/80 ${baseTypography[block.type]} !text-stone-400/80 border-transparent !bg-transparent !pl-0`}
          >
            {placeholderText}
          </span>
        )}
        <div
          ref={setCombinedRef}
          role="textbox"
          aria-multiline="true"
          aria-label={`Block ${index + 1} (${block.type})`}
          contentEditable
          suppressContentEditableWarning
          onFocus={() => onFocusBlock(block.id)}
          onInput={handleInput}
          onKeyDown={handleKeyDown}
          onPaste={handlePaste}
          className={`w-full min-h-[1.6em] focus:outline-none break-words whitespace-pre-wrap ${baseTypography[block.type]}`}
        />
      </div>
    </div>
  );
};

export const FullScreenMarkdownEditor: React.FC<FullScreenMarkdownEditorProps> = ({
  pane,
  post,
  onChange,
  onSwitchPane,
  onClose,
}) => {
  const isRawPane = pane === 'raw';
  const activeMarkdown = isRawPane ? post.rawContent : post.polishedContent;

  const [viewMode, setViewMode] = useState<'rich' | 'source'>('rich');
  const [canvasWidth, setCanvasWidth] = useState<'readable' | 'wide'>('readable');
  const [blocks, setBlocks] = useState<EditorBlock[]>(() =>
    parseMarkdownToBlocks(activeMarkdown)
  );
  const [focusedBlockId, setFocusedBlockId] = useState<string | null>(null);
  const [slashState, setSlashState] = useState<{
    blockId: string;
    query: string;
    top: number;
    left: number;
  } | null>(null);
  const [slashSelectedIndex, setSlashSelectedIndex] = useState(0);
  const [copiedCodeId, setCopiedCodeId] = useState<string | null>(null);

  // Floating selection formatting bubble
  const [selectionBar, setSelectionBar] = useState<{
    top: number;
    left: number;
    blockId: string;
  } | null>(null);
  const [showLinkInput, setShowLinkInput] = useState(false);
  const [linkUrlInput, setLinkUrlInput] = useState('');
  const savedSelectionRangeRef = useRef<Range | null>(null);

  const blockRefs = useRef<Map<string, HTMLElement>>(new Map());
  const pendingFocusRef = useRef<{ id: string; atStart: boolean } | null>(null);
  const lastSerializedRef = useRef<string>(activeMarkdown);
  const pageContainerRef = useRef<HTMLDivElement | null>(null);

  const registerRef = useCallback((id: string, el: HTMLElement | null) => {
    if (el) {
      blockRefs.current.set(id, el);
    } else {
      blockRefs.current.delete(id);
    }
  }, []);

  // Re-parse blocks when switching panes or if activeMarkdown changes externally
  useEffect(() => {
    if (activeMarkdown !== lastSerializedRef.current) {
      const parsed = parseMarkdownToBlocks(activeMarkdown);
      setBlocks(parsed);
      lastSerializedRef.current = activeMarkdown;
      setSlashState(null);
      setSelectionBar(null);
    }
  }, [activeMarkdown, pane]);

  // Apply deferred focus to newly created / navigated blocks
  useEffect(() => {
    const pending = pendingFocusRef.current;
    if (!pending) return;
    const target = blockRefs.current.get(pending.id);
    if (target) {
      pendingFocusRef.current = null;
      if (target.tagName === 'TEXTAREA' || target.tagName === 'INPUT') {
        target.focus();
      } else {
        placeCaret(target, pending.atStart);
      }
      setFocusedBlockId(pending.id);
    }
  }, [blocks]);

  const commitBlocks = useCallback(
    (nextBlocks: EditorBlock[]) => {
      const safeBlocks = nextBlocks.length > 0 ? nextBlocks : [createBlock('paragraph', '')];
      setBlocks(safeBlocks);
      const md = serializeBlocksToMarkdown(safeBlocks);
      lastSerializedRef.current = md;
      onChange(isRawPane ? { rawContent: md } : { polishedContent: md });
    },
    [isRawPane, onChange]
  );

  // Selection toolbar positioning
  const updateSelectionToolbar = useCallback(() => {
    if (viewMode !== 'rich' || showLinkInput) return;
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0 || sel.isCollapsed) {
      setSelectionBar(null);
      return;
    }

    const range = sel.getRangeAt(0);
    const text = sel.toString();
    if (!text.trim()) {
      setSelectionBar(null);
      return;
    }

    // Find which block owns the selection
    let matchedBlockId: string | null = null;
    blockRefs.current.forEach((el, id) => {
      if (el.contains(range.commonAncestorContainer) && el.getAttribute('contenteditable') === 'true') {
        matchedBlockId = id;
      }
    });

    if (!matchedBlockId) {
      setSelectionBar(null);
      return;
    }

    const rect = range.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) {
      setSelectionBar(null);
      return;
    }

    savedSelectionRangeRef.current = range.cloneRange();
    setSelectionBar({
      top: Math.max(68, rect.top - 48),
      left: Math.min(window.innerWidth - 180, Math.max(150, rect.left + rect.width / 2)),
      blockId: matchedBlockId,
    });
  }, [viewMode, showLinkInput]);

  useEffect(() => {
    const onSelectionChange = () => updateSelectionToolbar();
    document.addEventListener('selectionchange', onSelectionChange);
    return () => document.removeEventListener('selectionchange', onSelectionChange);
  }, [updateSelectionToolbar]);

  // Escape closes popovers first, then closes Full-Screen Editor
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (slashState) {
          e.preventDefault();
          setSlashState(null);
          return;
        }
        if (showLinkInput) {
          e.preventDefault();
          setShowLinkInput(false);
          return;
        }
        if (selectionBar) {
          setSelectionBar(null);
          return;
        }
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [slashState, showLinkInput, selectionBar, onClose]);

  const filteredSlashCommands = useMemo(() => {
    if (!slashState) return [];
    const q = slashState.query.trim().toLowerCase();
    if (!q) return SLASH_COMMANDS;
    return SLASH_COMMANDS.filter(
      (cmd) =>
        cmd.label.toLowerCase().includes(q) ||
        cmd.keywords.toLowerCase().includes(q) ||
        cmd.shortcut.toLowerCase().includes(q)
    );
  }, [slashState]);

  useEffect(() => {
    setSlashSelectedIndex(0);
  }, [slashState?.query, slashState?.blockId]);

  const applySlashCommand = useCallback(
    (cmd: SlashCommandOption, targetBlockId: string) => {
      const idx = blocks.findIndex((b) => b.id === targetBlockId);
      if (idx === -1) return;

      const updated = [...blocks];
      if (cmd.type === 'divider') {
        updated[idx] = { ...updated[idx], type: 'divider', content: '' };
        const nextPara = createBlock('paragraph', '');
        updated.splice(idx + 1, 0, nextPara);
        pendingFocusRef.current = { id: nextPara.id, atStart: true };
      } else {
        updated[idx] = {
          ...updated[idx],
          type: cmd.type,
          content: updated[idx].content.startsWith('/') ? '' : updated[idx].content,
          checked: cmd.type === 'todo' ? false : undefined,
          language: cmd.type === 'code' ? '' : undefined,
        };
        pendingFocusRef.current = { id: updated[idx].id, atStart: true };
      }

      setSlashState(null);
      commitBlocks(updated);
    },
    [blocks, commitBlocks]
  );

  const handleSlashKeyControl = useCallback(
    (e: React.KeyboardEvent): boolean => {
      if (!slashState || filteredSlashCommands.length === 0) return false;

      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSlashSelectedIndex((prev) => (prev + 1) % filteredSlashCommands.length);
        return true;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSlashSelectedIndex(
          (prev) => (prev - 1 + filteredSlashCommands.length) % filteredSlashCommands.length
        );
        return true;
      }
      if (e.key === 'Enter') {
        e.preventDefault();
        const chosen = filteredSlashCommands[slashSelectedIndex] || filteredSlashCommands[0];
        if (chosen) {
          applySlashCommand(chosen, slashState.blockId);
        }
        return true;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        setSlashState(null);
        return true;
      }
      return false;
    },
    [slashState, filteredSlashCommands, slashSelectedIndex, applySlashCommand]
  );

  const handleUpdateContent = useCallback(
    (id: string, content: string) => {
      const next = blocks.map((b) => (b.id === id ? { ...b, content } : b));
      commitBlocks(next);
    },
    [blocks, commitBlocks]
  );

  const handleConvertBlock = useCallback(
    (id: string, type: BlockType, newContent?: string, extra?: Partial<EditorBlock>) => {
      const idx = blocks.findIndex((b) => b.id === id);
      if (idx === -1) return;
      const next = [...blocks];
      if (type === 'divider') {
        next[idx] = { ...next[idx], type: 'divider', content: '' };
        const nextPara = createBlock('paragraph', '');
        next.splice(idx + 1, 0, nextPara);
        pendingFocusRef.current = { id: nextPara.id, atStart: true };
      } else {
        next[idx] = {
          ...next[idx],
          type,
          content: newContent !== undefined ? newContent : next[idx].content,
          checked: type === 'todo' ? extra?.checked ?? next[idx].checked ?? false : undefined,
          language: type === 'code' ? extra?.language ?? next[idx].language ?? '' : undefined,
        };
        pendingFocusRef.current = { id: next[idx].id, atStart: false };
      }
      commitBlocks(next);
    },
    [blocks, commitBlocks]
  );

  const handleEnterKey = useCallback(
    (id: string, splitBefore: string, splitAfter: string) => {
      const idx = blocks.findIndex((b) => b.id === id);
      if (idx === -1) return;
      const current = blocks[idx];
      const next = [...blocks];

      // Pressing Enter on an empty list item exits the list into a paragraph
      if (
        (current.type === 'bullet' || current.type === 'numbered' || current.type === 'todo') &&
        !splitBefore.trim() &&
        !splitAfter.trim()
      ) {
        next[idx] = { ...current, type: 'paragraph', content: '', checked: undefined };
        pendingFocusRef.current = { id: current.id, atStart: true };
        commitBlocks(next);
        return;
      }

      next[idx] = { ...current, content: splitBefore };
      const followType: BlockType =
        current.type === 'bullet' || current.type === 'numbered' || current.type === 'todo'
          ? current.type
          : 'paragraph';
      const newBlock = createBlock(
        followType,
        splitAfter,
        followType === 'todo' ? { checked: false } : undefined
      );
      next.splice(idx + 1, 0, newBlock);
      pendingFocusRef.current = { id: newBlock.id, atStart: true };
      commitBlocks(next);
    },
    [blocks, commitBlocks]
  );

  const handleBackspaceKey = useCallback(
    (id: string, atStart: boolean) => {
      const idx = blocks.findIndex((b) => b.id === id);
      if (idx === -1) return;
      const current = blocks[idx];
      const next = [...blocks];

      // If non-paragraph block is empty or backspace at start, convert to paragraph first
      if (current.type !== 'paragraph') {
        next[idx] = { ...current, type: 'paragraph', checked: undefined };
        pendingFocusRef.current = { id: current.id, atStart: true };
        commitBlocks(next);
        return;
      }

      if (idx === 0) return;

      const prev = next[idx - 1];
      if (!current.content) {
        next.splice(idx, 1);
        pendingFocusRef.current = { id: prev.id, atStart: false };
        commitBlocks(next);
        return;
      }

      if (atStart && prev.type !== 'divider' && prev.type !== 'code') {
        const mergedContent = prev.content + current.content;
        next[idx - 1] = { ...prev, content: mergedContent };
        next.splice(idx, 1);
        pendingFocusRef.current = { id: prev.id, atStart: false };
        commitBlocks(next);
      }
    },
    [blocks, commitBlocks]
  );

  const handleNavigateArrow = useCallback(
    (id: string, direction: 'up' | 'down') => {
      const idx = blocks.findIndex((b) => b.id === id);
      if (idx === -1) return;
      const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
      if (targetIdx < 0 || targetIdx >= blocks.length) return;
      const target = blocks[targetIdx];
      const el = blockRefs.current.get(target.id);
      if (el) {
        if (el.tagName === 'TEXTAREA' || el.tagName === 'INPUT') {
          el.focus();
        } else {
          placeCaret(el, direction === 'down');
        }
        setFocusedBlockId(target.id);
      }
    },
    [blocks]
  );

  const handlePasteMultiLine = useCallback(
    (id: string, pastedText: string) => {
      const idx = blocks.findIndex((b) => b.id === id);
      if (idx === -1) return;
      const parsed = parseMarkdownToBlocks(pastedText);
      if (parsed.length === 0) return;

      const next = [...blocks];
      const current = next[idx];
      if (!current.content.trim()) {
        next.splice(idx, 1, ...parsed);
      } else {
        next.splice(idx + 1, 0, ...parsed);
      }
      const lastInserted = parsed[parsed.length - 1];
      pendingFocusRef.current = { id: lastInserted.id, atStart: false };
      commitBlocks(next);
    },
    [blocks, commitBlocks]
  );

  const insertBlockBelow = (targetId: string, openSlash = false) => {
    const idx = blocks.findIndex((b) => b.id === targetId);
    const newBlk = createBlock('paragraph', '');
    const next = [...blocks];
    next.splice(idx === -1 ? next.length : idx + 1, 0, newBlk);
    pendingFocusRef.current = { id: newBlk.id, atStart: true };
    commitBlocks(next);

    if (openSlash) {
      requestAnimationFrame(() => {
        const el = blockRefs.current.get(newBlk.id);
        if (el) {
          const rect = el.getBoundingClientRect();
          setSlashState({
            blockId: newBlk.id,
            query: '',
            top: Math.min(window.innerHeight - 320, rect.bottom + 8),
            left: Math.max(16, Math.min(window.innerWidth - 300, rect.left)),
          });
        }
      });
    }
  };

  const deleteBlock = (id: string) => {
    const idx = blocks.findIndex((b) => b.id === id);
    if (idx === -1) return;
    const next = blocks.filter((b) => b.id !== id);
    if (next.length > 0) {
      const focusTarget = next[Math.max(0, idx - 1)];
      pendingFocusRef.current = { id: focusTarget.id, atStart: false };
    }
    commitBlocks(next);
  };

  const applyFloatingFormat = (format: 'bold' | 'italic' | 'strike' | 'code' | 'link', linkUrl?: string) => {
    if (!selectionBar) return;
    const el = blockRefs.current.get(selectionBar.blockId);
    if (!el) return;

    const sel = window.getSelection();
    if (savedSelectionRangeRef.current && sel) {
      sel.removeAllRanges();
      sel.addRange(savedSelectionRangeRef.current);
    }

    if (format === 'bold') {
      document.execCommand('bold');
    } else if (format === 'italic') {
      document.execCommand('italic');
    } else if (format === 'strike') {
      document.execCommand('strikeThrough');
    } else if (format === 'code' && sel && sel.rangeCount > 0) {
      const range = sel.getRangeAt(0);
      const codeEl = document.createElement('code');
      codeEl.className = 'ot-inline-code';
      codeEl.textContent = range.toString();
      range.deleteContents();
      range.insertNode(codeEl);
    } else if (format === 'link' && linkUrl && sel && sel.rangeCount > 0) {
      const range = sel.getRangeAt(0);
      const anchor = document.createElement('a');
      anchor.href = linkUrl.trim().startsWith('http') || linkUrl.trim().startsWith('mailto:') || linkUrl.trim().startsWith('/')
        ? linkUrl.trim()
        : `https://${linkUrl.trim()}`;
      anchor.target = '_blank';
      anchor.rel = 'noopener noreferrer';
      anchor.className = 'ot-inline-link';
      anchor.textContent = range.toString();
      range.deleteContents();
      range.insertNode(anchor);
    }

    const md = domElementToInlineMarkdown(el);
    handleUpdateContent(selectionBar.blockId, md);
    setShowLinkInput(false);
    setLinkUrlInput('');
    setSelectionBar(null);
  };

  const wordCount = useMemo(() => {
    const trimmed = activeMarkdown.trim();
    if (!trimmed) return 0;
    return trimmed.split(/\s+/).length;
  }, [activeMarkdown]);

  const charCount = activeMarkdown.length;
  const combinedCharCount = post.polishedContent.length + post.rawContent.length;
  const xLimit = 280;
  const linkedInLimit = 3000;

  let numberedRun = 0;

  return (
    <div
      className={`fixed inset-0 z-50 flex flex-col font-sans ${
        isRawPane ? 'bg-[#FBF7EC] text-stone-900' : 'bg-[#FCFBF8] text-stone-900'
      }`}
      role="dialog"
      aria-modal="true"
      aria-label={`Full-screen editor for ${isRawPane ? 'Original Human Thinking' : 'AI Polished Post'}`}
    >
      {/* STICKY EDITOR TOP BAR */}
      <header className="sticky top-0 z-30 border-b border-stone-200/90 bg-white/90 backdrop-blur-md px-3 sm:px-6 h-14 flex items-center justify-between gap-3 shrink-0">
        {/* Left: Pane identity & Quick Pane Switcher */}
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#F4F1EA] border border-stone-200">
            <button
              type="button"
              onClick={() => onSwitchPane('polished')}
              className={`px-2.5 py-1 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition ${
                !isRawPane
                  ? 'bg-teal-700 text-white shadow-sm'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">AI Polished</span>
            </button>
            <button
              type="button"
              onClick={() => onSwitchPane('raw')}
              className={`px-2.5 py-1 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition ${
                isRawPane
                  ? 'bg-amber-500 text-stone-950 font-bold shadow-sm'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              <Brain className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Human Thinking</span>
            </button>
          </div>

          <span className="hidden md:inline-flex items-center gap-1.5 text-[11px] font-medium text-stone-500">
            <HardDrive className="w-3.5 h-3.5 text-teal-700" aria-hidden="true" />
            <span>Auto-saved offline</span>
          </span>
        </div>

        {/* Center/Right: Mode toggle, width toggle & Exit */}
        <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setCanvasWidth((prev) => (prev === 'readable' ? 'wide' : 'readable'))}
            className="hidden md:inline-flex items-center gap-1.5 min-h-[32px] px-2.5 py-1 rounded-xl bg-[#F4F1EA] hover:bg-stone-200/70 border border-stone-200 text-xs font-medium text-stone-700 transition"
            title={canvasWidth === 'readable' ? 'Switch to wide full-canvas view' : 'Switch to readable column width'}
          >
            {canvasWidth === 'readable' ? (
              <>
                <Maximize className="w-3.5 h-3.5 text-teal-700" aria-hidden="true" />
                <span>Wide</span>
              </>
            ) : (
              <>
                <AlignCenter className="w-3.5 h-3.5 text-teal-700" aria-hidden="true" />
                <span>Readable</span>
              </>
            )}
          </button>

          <div className="inline-flex p-0.5 rounded-xl bg-[#F4F1EA] border border-stone-200 text-xs">
            <button
              type="button"
              onClick={() => {
                if (viewMode === 'source') {
                  setBlocks(parseMarkdownToBlocks(activeMarkdown));
                }
                setViewMode('rich');
              }}
              className={`px-2.5 py-1 rounded-lg font-semibold transition ${
                viewMode === 'rich' ? 'bg-white text-stone-900 shadow-sm' : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              Rich Editor
            </button>
            <button
              type="button"
              onClick={() => setViewMode('source')}
              className={`px-2.5 py-1 rounded-lg font-semibold transition ${
                viewMode === 'source' ? 'bg-white text-stone-900 shadow-sm' : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              Markdown
            </button>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="min-h-[36px] px-3 sm:px-3.5 rounded-xl bg-stone-900 hover:bg-stone-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition shadow-sm"
            title="Exit full-screen editor (Esc)"
          >
            <Minimize2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Done</span>
          </button>
        </div>
      </header>

      {/* LIVE CHARACTER COUNT & PLATFORM LIMIT BAR */}
      <div
        aria-live="off"
        className={`border-b border-stone-200/70 px-3 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px] shrink-0 ${
          isRawPane ? 'bg-[#F6F0DF]' : 'bg-[#F4F1EA]'
        }`}
      >
        <div className="flex flex-wrap items-center gap-2">
          {!isRawPane ? (
            <>
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full font-mono font-semibold border ${
                  charCount <= xLimit
                    ? 'bg-teal-50 border-teal-200 text-teal-800'
                    : 'bg-amber-50 border-amber-200 text-amber-900'
                }`}
              >
                <span>X:</span>
                <span>
                  {charCount.toLocaleString()} / {xLimit}
                </span>
                <span className="font-sans font-medium opacity-80 hidden sm:inline">
                  {charCount <= xLimit ? `(${xLimit - charCount} left)` : '(Thread / link)'}
                </span>
              </span>

              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full font-mono font-semibold border ${
                  charCount <= linkedInLimit
                    ? 'bg-teal-50 border-teal-200 text-teal-800'
                    : 'bg-red-50 border-red-200 text-red-700'
                }`}
              >
                <span>LinkedIn:</span>
                <span>
                  {charCount.toLocaleString()} / {linkedInLimit.toLocaleString()}
                </span>
                <span className="font-sans font-medium opacity-85 hidden sm:inline">
                  {charCount <= linkedInLimit
                    ? `(${(linkedInLimit - charCount).toLocaleString()} left)`
                    : `(${(charCount - linkedInLimit).toLocaleString()} over)`}
                </span>
              </span>
            </>
          ) : (
            <>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full font-mono font-semibold bg-white border border-amber-200 text-amber-950">
                <span>Raw notes: {charCount.toLocaleString()} chars</span>
              </span>

              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full font-mono font-semibold border ${
                  combinedCharCount <= linkedInLimit
                    ? 'bg-teal-50 border-teal-200 text-teal-800'
                    : 'bg-amber-100/80 border-amber-300 text-amber-950'
                }`}
              >
                <span>LinkedIn fold total:</span>
                <span>
                  {combinedCharCount.toLocaleString()} / {linkedInLimit.toLocaleString()}
                </span>
                <span className="font-sans font-medium opacity-85 hidden sm:inline">
                  {combinedCharCount <= linkedInLimit ? '(Fits in-feed)' : '(Use Share URL / PDF)'}
                </span>
              </span>
            </>
          )}
        </div>

        <span className="text-stone-600 font-mono">
          {wordCount.toLocaleString()} {wordCount === 1 ? 'word' : 'words'}
        </span>
      </div>

      {/* MAIN DOCUMENT CANVAS */}
      <div
        ref={pageContainerRef}
        className="flex-1 overflow-y-auto flex flex-col"
        onClick={(e) => {
          if (e.target === pageContainerRef.current && viewMode === 'rich' && blocks.length > 0) {
            const last = blocks[blocks.length - 1];
            const el = blockRefs.current.get(last.id);
            if (el) placeCaret(el, false);
          }
        }}
      >
        <div
          className={`w-full mx-auto px-5 sm:px-12 lg:px-16 py-8 sm:py-12 flex-1 flex flex-col space-y-6 transition-all duration-200 ${
            canvasWidth === 'wide' ? 'max-w-6xl' : 'max-w-4xl'
          }`}
        >
          {/* Page Title & Metadata Header */}
          <div className="space-y-3 pb-5 border-b border-stone-200/80 shrink-0">
            <input
              aria-label="Post title"
              type="text"
              value={post.title}
              onChange={(e) => onChange({ title: e.target.value })}
              placeholder="Untitled post..."
              className="w-full bg-transparent text-3xl sm:text-5xl font-extrabold tracking-tight text-stone-900 placeholder-stone-300 focus:outline-none leading-tight"
            />

            {isRawPane && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-amber-100/50 border border-amber-200/80 min-w-0">
                  <Clock className="w-3.5 h-3.5 text-amber-700 shrink-0" aria-hidden="true" />
                  <input
                    aria-label="Origin note date and time"
                    type="text"
                    value={post.rawNoteDate}
                    onChange={(e) => onChange({ rawNoteDate: e.target.value })}
                    placeholder="Auto-set when you start writing..."
                    className="w-full min-w-0 bg-transparent text-xs text-amber-950 placeholder-amber-700/50 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => onChange({ rawNoteDate: formatOriginTimestamp() })}
                    title="Reset date & time to current time"
                    aria-label="Reset origin note date and time to current time"
                    className="p-1 rounded-md text-amber-700/75 hover:text-amber-950 hover:bg-amber-200/60 transition shrink-0"
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
                <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-amber-100/50 border border-amber-200/80">
                  <MapPin className="w-3.5 h-3.5 text-amber-700 shrink-0" aria-hidden="true" />
                  <input
                    aria-label="Origin note context"
                    type="text"
                    value={post.rawNoteContext}
                    onChange={(e) => onChange({ rawNoteContext: e.target.value })}
                    placeholder="Where / how this thought happened"
                    className="w-full bg-transparent text-xs text-amber-950 placeholder-amber-700/50 focus:outline-none"
                  />
                </div>
              </div>
            )}
          </div>

          {/* EDITOR BODY */}
          {viewMode === 'rich' ? (
            <div className="space-y-2 pb-24 flex-1">
              {blocks.map((block, index) => {
                if (block.type === 'numbered') {
                  numberedRun = index > 0 && blocks[index - 1].type === 'numbered' ? numberedRun + 1 : 1;
                } else {
                  numberedRun = 0;
                }

                return (
                  <div
                    key={block.id}
                    className="group relative flex items-start rounded-xl py-0.5 transition"
                  >
                    {/* Block Body */}
                    {block.type === 'divider' ? (
                      <div className="flex-1 py-4 flex items-center gap-2">
                        <hr className="flex-1 border-stone-300" />
                        <button
                          type="button"
                          onClick={() => deleteBlock(block.id)}
                          className="opacity-0 group-hover:opacity-100 text-[11px] text-stone-400 hover:text-red-600 px-1.5 py-0.5 rounded transition"
                          title="Remove divider"
                        >
                          Remove
                        </button>
                      </div>
                    ) : block.type === 'code' ? (
                      <div className="flex-1 rounded-xl bg-[#17191C] text-stone-100 border border-stone-800 overflow-hidden my-1.5">
                        <div className="px-3.5 py-2 bg-stone-900 border-b border-stone-800 flex items-center justify-between gap-2">
                          <input
                            aria-label="Code language"
                            type="text"
                            value={block.language || ''}
                            onChange={(e) => {
                              const next = blocks.map((b) =>
                                b.id === block.id ? { ...b, language: e.target.value } : b
                              );
                              commitBlocks(next);
                            }}
                            placeholder="plain text"
                            className="bg-transparent text-xs font-mono text-amber-300 placeholder-stone-500 focus:outline-none w-36"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard.writeText(block.content);
                              setCopiedCodeId(block.id);
                              setTimeout(() => setCopiedCodeId(null), 1500);
                            }}
                            className="text-xs text-stone-400 hover:text-white inline-flex items-center gap-1"
                          >
                            {copiedCodeId === block.id ? (
                              <>
                                <Check className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                                <span>Copied</span>
                              </>
                            ) : (
                              <>
                                <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Copy</span>
                              </>
                            )}
                          </button>
                        </div>
                        <textarea
                          ref={(el) => registerRef(block.id, el)}
                          aria-label="Code block content"
                          value={block.content}
                          onFocus={() => setFocusedBlockId(block.id)}
                          onChange={(e) => handleUpdateContent(block.id, e.target.value)}
                          placeholder="// Write or paste code..."
                          rows={Math.max(3, block.content.split('\n').length)}
                          className="w-full p-4 bg-transparent font-mono text-sm text-stone-100 placeholder-stone-500 focus:outline-none resize-y"
                        />
                      </div>
                    ) : (
                      <RichTextBlockInput
                        block={block}
                        index={index}
                        numberedIndex={numberedRun}
                        isFocused={focusedBlockId === block.id}
                        isRawPane={isRawPane}
                        registerRef={registerRef}
                        onFocusBlock={(id) => {
                          setFocusedBlockId(id);
                        }}
                        onUpdateContent={handleUpdateContent}
                        onConvertBlock={handleConvertBlock}
                        onEnterKey={handleEnterKey}
                        onBackspaceKey={handleBackspaceKey}
                        onNavigateArrow={handleNavigateArrow}
                        onPasteMultiLine={handlePasteMultiLine}
                        onSlashQueryChange={(id, query, rect) => {
                          if (!id || !rect) {
                            setSlashState(null);
                          } else {
                            setSlashState({
                              blockId: id,
                              query,
                              top: Math.min(window.innerHeight - 320, rect.bottom + 8),
                              left: Math.max(16, Math.min(window.innerWidth - 300, rect.left)),
                            });
                          }
                        }}
                        onSlashKeyControl={handleSlashKeyControl}
                      />
                    )}
                  </div>
                );
              })}

              {/* Quick bottom click-to-add / slash trigger area */}
              <button
                type="button"
                onClick={() => {
                  const last = blocks[blocks.length - 1];
                  if (last && !last.content && last.type === 'paragraph') {
                    const el = blockRefs.current.get(last.id);
                    if (el) placeCaret(el, true);
                  } else {
                    insertBlockBelow(last?.id || '', true);
                  }
                }}
                className="mt-4 w-full text-left py-3 text-xs text-stone-400 hover:text-stone-600 transition"
              >
                + Click here or type <code className="font-mono bg-stone-200/70 px-1.5 py-0.5 rounded text-stone-700">/</code> to insert blocks
              </button>
            </div>
          ) : (
            <div className="flex-1 flex flex-col pb-12">
              <textarea
                aria-label="Raw Markdown source"
                value={activeMarkdown}
                onChange={(e) => {
                  const nextMd = e.target.value;
                  lastSerializedRef.current = nextMd;
                  onChange(isRawPane ? { rawContent: nextMd } : { polishedContent: nextMd });
                }}
                placeholder="Start writing in Markdown..."
                className="w-full flex-1 min-h-[65vh] bg-transparent font-mono text-[15px] sm:text-base leading-[1.85] text-stone-900 placeholder-stone-400 focus:outline-none resize-none"
              />
            </div>
          )}
        </div>
      </div>

      {/* FLOATING SELECTION FORMATTING BUBBLE */}
      {selectionBar && viewMode === 'rich' && (
        <div
          style={{
            top: `${selectionBar.top}px`,
            left: `${selectionBar.left}px`,
            transform: 'translateX(-50%)',
          }}
          className="fixed z-50 bg-stone-900 text-white rounded-xl shadow-2xl border border-stone-700 p-1 flex items-center gap-0.5"
          onMouseDown={(e) => {
            if (!showLinkInput) e.preventDefault();
          }}
        >
          {!showLinkInput ? (
            <>
              <button
                type="button"
                onClick={() => applyFloatingFormat('bold')}
                className="p-2 rounded-lg hover:bg-stone-800 transition"
                title="Bold (Cmd/Ctrl+B)"
                aria-label="Bold"
              >
                <Bold className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => applyFloatingFormat('italic')}
                className="p-2 rounded-lg hover:bg-stone-800 transition"
                title="Italic (Cmd/Ctrl+I)"
                aria-label="Italic"
              >
                <Italic className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => applyFloatingFormat('strike')}
                className="p-2 rounded-lg hover:bg-stone-800 transition"
                title="Strikethrough (Cmd/Ctrl+Shift+S)"
                aria-label="Strikethrough"
              >
                <Strikethrough className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => applyFloatingFormat('code')}
                className="p-2 rounded-lg hover:bg-stone-800 transition"
                title="Inline code (Cmd/Ctrl+E)"
                aria-label="Inline code"
              >
                <Code className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
              <div className="w-px h-4 bg-stone-700 mx-0.5" />
              <button
                type="button"
                onClick={() => setShowLinkInput(true)}
                className="px-2 py-1.5 rounded-lg hover:bg-stone-800 transition inline-flex items-center gap-1 text-xs font-medium"
                title="Add link"
                aria-label="Add link"
              >
                <Link2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Link</span>
              </button>
            </>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (linkUrlInput.trim()) {
                  applyFloatingFormat('link', linkUrlInput);
                }
              }}
              className="flex items-center gap-1.5 px-1.5 py-0.5"
            >
              <input
                autoFocus
                type="text"
                value={linkUrlInput}
                onChange={(e) => setLinkUrlInput(e.target.value)}
                placeholder="Paste link (https://...)"
                className="w-48 bg-stone-800 border border-stone-700 rounded-lg px-2.5 py-1 text-xs text-white placeholder-stone-400 focus:outline-none focus:border-teal-500"
              />
              <button
                type="submit"
                className="px-2.5 py-1 rounded-lg bg-teal-600 hover:bg-teal-500 text-white text-xs font-semibold"
              >
                Apply
              </button>
            </form>
          )}
        </div>
      )}

      {/* SLASH COMMAND PALETTE */}
      {slashState && viewMode === 'rich' && (
        <div
          style={{ top: `${slashState.top}px`, left: `${slashState.left}px` }}
          className="fixed z-50 w-72 max-h-80 overflow-y-auto bg-white border border-stone-200 rounded-2xl shadow-2xl p-1.5 space-y-0.5"
        >
          <div className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-stone-400">
            Basic Blocks {slashState.query ? `· "${slashState.query}"` : ''}
          </div>
          {filteredSlashCommands.length === 0 ? (
            <div className="px-3 py-3 text-xs text-stone-500">No matching block types</div>
          ) : (
            filteredSlashCommands.map((cmd, idx) => {
              const Icon = cmd.icon;
              const isSelected = idx === slashSelectedIndex;
              return (
                <button
                  key={cmd.type}
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    applySlashCommand(cmd, slashState.blockId);
                  }}
                  className={`w-full px-2.5 py-2 rounded-xl text-left flex items-center justify-between gap-2.5 transition ${
                    isSelected ? 'bg-[#F4F1EA]' : 'hover:bg-[#F4F1EA]/70'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-8 h-8 rounded-lg bg-white border border-stone-200 flex items-center justify-center text-stone-700 shrink-0 shadow-xs">
                      <Icon className="w-4 h-4" aria-hidden="true" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-stone-900">{cmd.label}</p>
                      <p className="text-[11px] text-stone-500 truncate">{cmd.description}</p>
                    </div>
                  </div>
                  <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-stone-100 text-stone-500 border border-stone-200 shrink-0">
                    {cmd.shortcut}
                  </span>
                </button>
              );
            })
          )}
        </div>
      )}
    </div>
  );
};
