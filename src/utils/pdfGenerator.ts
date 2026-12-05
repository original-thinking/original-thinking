import jsPDF from 'jspdf';
import { PostData } from '../types';
import { createZipBlob, dataUrlToUint8Array, triggerDownload } from './zipGenerator';

export type CarouselPlatform = 'linkedin' | 'x';
export type CarouselAspect = '4:5' | '1:1';
export type CarouselThemeId = 'editorial' | 'midnight' | 'ocean' | 'botanical' | 'mono';
export type CarouselBackgroundTexture = 'dots' | 'grid' | 'clean';

export interface CarouselStyleOptions {
  themeId: CarouselThemeId;
  backgroundTexture: CarouselBackgroundTexture;
  showAuthorHeader: boolean;
  showTitle: boolean;
  showTags: boolean;
  showRawMetadata: boolean;
  showTopSwitchBar: boolean;
  showSwipeButton: boolean;
  addBorder: boolean;
  portraitEffect: boolean;
  showLeftAccentStripe: boolean;
  cardShadow: boolean;
}

export const DEFAULT_CAROUSEL_STYLE: CarouselStyleOptions = {
  themeId: 'editorial',
  backgroundTexture: 'dots',
  showAuthorHeader: true,
  showTitle: true,
  showTags: true,
  showRawMetadata: true,
  showTopSwitchBar: true,
  showSwipeButton: true,
  addBorder: false,
  portraitEffect: false,
  showLeftAccentStripe: true,
  cardShadow: true,
};

const CAROUSEL_STYLE_STORAGE_KEY = 'ot_carousel_style_v1';

export function loadSavedCarouselStyle(): CarouselStyleOptions {
  try {
    const raw = localStorage.getItem(CAROUSEL_STYLE_STORAGE_KEY);
    if (!raw) return DEFAULT_CAROUSEL_STYLE;
    const parsed = JSON.parse(raw) as Partial<CarouselStyleOptions>;
    return {
      ...DEFAULT_CAROUSEL_STYLE,
      ...parsed,
    };
  } catch {
    return DEFAULT_CAROUSEL_STYLE;
  }
}

export function saveCarouselStyle(style: CarouselStyleOptions): void {
  try {
    localStorage.setItem(CAROUSEL_STYLE_STORAGE_KEY, JSON.stringify(style));
  } catch {
    // Ignore storage quota / privacy errors
  }
}

export interface CarouselThemePalette {
  id: CarouselThemeId;
  name: string;
  description: string;
  isDark: boolean;
  swatchPrimary: string;
  swatchSecondary: string;
  canvasBg: string;
  patternColor: string;
  frameBorderColor: string;
  topGradientStart: string;
  topGradientEnd: string;
  switchBarBg: string;
  switchBarBorder: string;
  switchInactiveText: string;
  counterBg: string;
  counterText: string;
  // Polished card tokens
  polishedAccent: string;
  polishedCardBg: string;
  polishedCardBorder: string;
  polishedTitleColor: string;
  polishedTextColor: string;
  polishedHeadingColor: string;
  polishedMutedColor: string;
  polishedCodeBg: string;
  polishedCodeColor: string;
  polishedDividerColor: string;
  polishedFooterBg: string;
  polishedFooterText: string;
  // Raw card tokens
  rawActiveBg: string;
  rawAccent: string;
  rawCardBg: string;
  rawCardBorder: string;
  rawBadgeBg: string;
  rawBadgeBorder: string;
  rawBadgeText: string;
  rawHeaderTitleColor: string;
  rawHeaderSubColor: string;
  rawMetaBg: string;
  rawMetaBorder: string;
  rawMetaText: string;
  rawMetaSubText: string;
  rawTextColor: string;
  rawHeadingColor: string;
  rawCodeBg: string;
  rawCodeColor: string;
  rawDividerColor: string;
  rawFooterBg: string;
  rawFooterBorder: string;
  rawFooterText: string;
}

export const CAROUSEL_THEMES: Record<CarouselThemeId, CarouselThemePalette> = {
  editorial: {
    id: 'editorial',
    name: 'Editorial Paper',
    description: 'Warm stone, deep teal & amber draft card',
    isDark: false,
    swatchPrimary: '#0F766E',
    swatchSecondary: '#D97706',
    canvasBg: '#FCFBF8',
    patternColor: 'rgba(120, 113, 108, 0.14)',
    frameBorderColor: '#D6D3CD',
    topGradientStart: '#0F766E',
    topGradientEnd: '#D97706',
    switchBarBg: '#F4F1EA',
    switchBarBorder: '#E7E2D8',
    switchInactiveText: '#57534E',
    counterBg: '#E7E2D8',
    counterText: '#44403C',
    polishedAccent: '#0F766E',
    polishedCardBg: '#FFFFFF',
    polishedCardBorder: '#E7E2D8',
    polishedTitleColor: '#1C1917',
    polishedTextColor: '#292524',
    polishedHeadingColor: '#0F766E',
    polishedMutedColor: '#57534E',
    polishedCodeBg: '#F4F1EA',
    polishedCodeColor: '#9A3412',
    polishedDividerColor: '#E7E2D8',
    polishedFooterBg: '#0F766E',
    polishedFooterText: '#FFFFFF',
    rawActiveBg: '#B45309',
    rawAccent: '#D97706',
    rawCardBg: '#FBF7EC',
    rawCardBorder: '#FDE68A',
    rawBadgeBg: '#FEF3C7',
    rawBadgeBorder: '#FCD34D',
    rawBadgeText: '#92400E',
    rawHeaderTitleColor: '#451A03',
    rawHeaderSubColor: 'rgba(120, 53, 15, 0.78)',
    rawMetaBg: 'rgba(254, 243, 199, 0.55)',
    rawMetaBorder: 'rgba(253, 230, 138, 0.95)',
    rawMetaText: '#78350F',
    rawMetaSubText: '#92400E',
    rawTextColor: '#1C1917',
    rawHeadingColor: '#92400E',
    rawCodeBg: '#FEF3C7',
    rawCodeColor: '#78350F',
    rawDividerColor: '#FDE68A',
    rawFooterBg: '#F4F1EA',
    rawFooterBorder: '#E7E2D8',
    rawFooterText: '#57534E',
  },
  midnight: {
    id: 'midnight',
    name: 'Midnight Ink',
    description: 'Deep slate dark mode with teal & gold glow',
    isDark: true,
    swatchPrimary: '#0F172A',
    swatchSecondary: '#14B8A6',
    canvasBg: '#0F172A',
    patternColor: 'rgba(148, 163, 184, 0.14)',
    frameBorderColor: 'rgba(148, 163, 184, 0.28)',
    topGradientStart: '#14B8A6',
    topGradientEnd: '#F59E0B',
    switchBarBg: '#1E293B',
    switchBarBorder: '#334155',
    switchInactiveText: '#CBD5E1',
    counterBg: '#334155',
    counterText: '#F8FAFC',
    polishedAccent: '#0D9488',
    polishedCardBg: '#1E293B',
    polishedCardBorder: '#334155',
    polishedTitleColor: '#F8FAFC',
    polishedTextColor: '#E2E8F0',
    polishedHeadingColor: '#2DD4BF',
    polishedMutedColor: '#94A3B8',
    polishedCodeBg: '#0F172A',
    polishedCodeColor: '#FCD34D',
    polishedDividerColor: '#334155',
    polishedFooterBg: '#0D9488',
    polishedFooterText: '#FFFFFF',
    rawActiveBg: '#D97706',
    rawAccent: '#F59E0B',
    rawCardBg: '#1C1917',
    rawCardBorder: '#78350F',
    rawBadgeBg: 'rgba(245, 158, 11, 0.18)',
    rawBadgeBorder: 'rgba(245, 158, 11, 0.45)',
    rawBadgeText: '#FCD34D',
    rawHeaderTitleColor: '#FEF3C7',
    rawHeaderSubColor: 'rgba(253, 230, 138, 0.72)',
    rawMetaBg: 'rgba(120, 53, 15, 0.32)',
    rawMetaBorder: 'rgba(217, 119, 6, 0.45)',
    rawMetaText: '#FDE68A',
    rawMetaSubText: '#FCD34D',
    rawTextColor: '#F5F5F4',
    rawHeadingColor: '#FBBF24',
    rawCodeBg: '#292524',
    rawCodeColor: '#FDE68A',
    rawDividerColor: '#44403C',
    rawFooterBg: '#1E293B',
    rawFooterBorder: '#334155',
    rawFooterText: '#E2E8F0',
  },
  ocean: {
    id: 'ocean',
    name: 'Ocean Blueprint',
    description: 'Crisp cobalt blue & sky drafting studio',
    isDark: false,
    swatchPrimary: '#1D4ED8',
    swatchSecondary: '#0284C7',
    canvasBg: '#F4F8FC',
    patternColor: 'rgba(37, 99, 235, 0.13)',
    frameBorderColor: '#BFDBFE',
    topGradientStart: '#1D4ED8',
    topGradientEnd: '#0EA5E9',
    switchBarBg: '#EFF6FF',
    switchBarBorder: '#DBEAFE',
    switchInactiveText: '#475569',
    counterBg: '#DBEAFE',
    counterText: '#1E3A8A',
    polishedAccent: '#1D4ED8',
    polishedCardBg: '#FFFFFF',
    polishedCardBorder: '#DBEAFE',
    polishedTitleColor: '#0F172A',
    polishedTextColor: '#1E293B',
    polishedHeadingColor: '#1D4ED8',
    polishedMutedColor: '#64748B',
    polishedCodeBg: '#EFF6FF',
    polishedCodeColor: '#0369A1',
    polishedDividerColor: '#DBEAFE',
    polishedFooterBg: '#1D4ED8',
    polishedFooterText: '#FFFFFF',
    rawActiveBg: '#0369A1',
    rawAccent: '#0284C7',
    rawCardBg: '#F8FAFC',
    rawCardBorder: '#BAE6FD',
    rawBadgeBg: '#E0F2FE',
    rawBadgeBorder: '#7DD3FC',
    rawBadgeText: '#075985',
    rawHeaderTitleColor: '#0C4A6E',
    rawHeaderSubColor: 'rgba(3, 105, 161, 0.78)',
    rawMetaBg: 'rgba(224, 242, 254, 0.65)',
    rawMetaBorder: 'rgba(125, 211, 252, 0.85)',
    rawMetaText: '#0C4A6E',
    rawMetaSubText: '#0369A1',
    rawTextColor: '#0F172A',
    rawHeadingColor: '#0369A1',
    rawCodeBg: '#E0F2FE',
    rawCodeColor: '#075985',
    rawDividerColor: '#BAE6FD',
    rawFooterBg: '#EFF6FF',
    rawFooterBorder: '#DBEAFE',
    rawFooterText: '#1E3A8A',
  },
  botanical: {
    id: 'botanical',
    name: 'Sage & Terracotta',
    description: 'Deep forest green paired with warm clay',
    isDark: false,
    swatchPrimary: '#166534',
    swatchSecondary: '#C2410C',
    canvasBg: '#F5F7F2',
    patternColor: 'rgba(22, 101, 52, 0.13)',
    frameBorderColor: '#BBF7D0',
    topGradientStart: '#15803D',
    topGradientEnd: '#EA580C',
    switchBarBg: '#ECFDF5',
    switchBarBorder: '#D1FAE5',
    switchInactiveText: '#44403C',
    counterBg: '#D1FAE5',
    counterText: '#14532D',
    polishedAccent: '#166534',
    polishedCardBg: '#FFFFFF',
    polishedCardBorder: '#DCFCE7',
    polishedTitleColor: '#14532D',
    polishedTextColor: '#1C1917',
    polishedHeadingColor: '#15803D',
    polishedMutedColor: '#57534E',
    polishedCodeBg: '#F0FDF4',
    polishedCodeColor: '#9A3412',
    polishedDividerColor: '#DCFCE7',
    polishedFooterBg: '#166534',
    polishedFooterText: '#FFFFFF',
    rawActiveBg: '#C2410C',
    rawAccent: '#EA580C',
    rawCardBg: '#FFF8F3',
    rawCardBorder: '#FED7AA',
    rawBadgeBg: '#FFEDD5',
    rawBadgeBorder: '#FDBA74',
    rawBadgeText: '#9A3412',
    rawHeaderTitleColor: '#7C2D12',
    rawHeaderSubColor: 'rgba(154, 52, 18, 0.78)',
    rawMetaBg: 'rgba(255, 237, 213, 0.6)',
    rawMetaBorder: 'rgba(253, 186, 116, 0.9)',
    rawMetaText: '#7C2D12',
    rawMetaSubText: '#9A3412',
    rawTextColor: '#1C1917',
    rawHeadingColor: '#9A3412',
    rawCodeBg: '#FFEDD5',
    rawCodeColor: '#7C2D12',
    rawDividerColor: '#FED7AA',
    rawFooterBg: '#ECFDF5',
    rawFooterBorder: '#D1FAE5',
    rawFooterText: '#14532D',
  },
  mono: {
    id: 'mono',
    name: 'Crisp Monograph',
    description: 'High-contrast gallery black & white ink',
    isDark: false,
    swatchPrimary: '#171717',
    swatchSecondary: '#737373',
    canvasBg: '#F5F5F5',
    patternColor: 'rgba(23, 23, 23, 0.14)',
    frameBorderColor: '#A3A3A3',
    topGradientStart: '#171717',
    topGradientEnd: '#525252',
    switchBarBg: '#EAEAEA',
    switchBarBorder: '#D4D4D4',
    switchInactiveText: '#525252',
    counterBg: '#D4D4D4',
    counterText: '#171717',
    polishedAccent: '#171717',
    polishedCardBg: '#FFFFFF',
    polishedCardBorder: '#D4D4D4',
    polishedTitleColor: '#171717',
    polishedTextColor: '#262626',
    polishedHeadingColor: '#171717',
    polishedMutedColor: '#525252',
    polishedCodeBg: '#F5F5F5',
    polishedCodeColor: '#171717',
    polishedDividerColor: '#E5E5E5',
    polishedFooterBg: '#171717',
    polishedFooterText: '#FFFFFF',
    rawActiveBg: '#262626',
    rawAccent: '#525252',
    rawCardBg: '#FAFAFA',
    rawCardBorder: '#D4D4D4',
    rawBadgeBg: '#EFEFEF',
    rawBadgeBorder: '#D4D4D4',
    rawBadgeText: '#262626',
    rawHeaderTitleColor: '#171717',
    rawHeaderSubColor: '#525252',
    rawMetaBg: '#F0F0F0',
    rawMetaBorder: '#D4D4D4',
    rawMetaText: '#262626',
    rawMetaSubText: '#525252',
    rawTextColor: '#171717',
    rawHeadingColor: '#262626',
    rawCodeBg: '#EAEAEA',
    rawCodeColor: '#171717',
    rawDividerColor: '#D4D4D4',
    rawFooterBg: '#EAEAEA',
    rawFooterBorder: '#D4D4D4',
    rawFooterText: '#171717',
  },
};

export interface CarouselRenderOptions {
  platform?: CarouselPlatform;
  aspect?: CarouselAspect;
  style?: Partial<CarouselStyleOptions>;
}

export interface CarouselSlide {
  dataUrl: string;
  label: string;
  kind: 'polished' | 'raw';
  pageNumber: number;
  width: number;
  height: number;
}

const SLIDE_W = 1080;
const SLIDE_H = 1350;
// Render at 1.5x for crisp retina previews & exports while keeping file size lean
const SCALE = 1.5;

interface TextSpan {
  text: string;
  bold?: boolean;
  italic?: boolean;
  code?: boolean;
  strike?: boolean;
}

interface ParsedBlock {
  type: 'heading' | 'paragraph' | 'bullet' | 'numbered' | 'quote' | 'divider' | 'spacer';
  level?: number;
  prefix?: string;
  spans: TextSpan[];
}

/**
 * Parses inline Markdown spans (**bold**, *italic*, `code`, ~~strike~~, [label](url))
 */
function parseInlineSpans(input: string): TextSpan[] {
  const cleaned = input.replace(/\[([^\]\n]+)\]\(([^)\s]+)\)/g, '$1');
  const spans: TextSpan[] = [];
  const tokenRegex = /(\*\*[^*\n]+\*\*|__[^_\n]+__|`[^`\n]+`|~~[^~\n]+~~|\*[^*\n]+\*|_[^_\n]+_)/g;

  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = tokenRegex.exec(cleaned)) !== null) {
    if (match.index > lastIndex) {
      spans.push({ text: cleaned.slice(lastIndex, match.index) });
    }
    const token = match[0];
    if (token.startsWith('**') || token.startsWith('__')) {
      spans.push({ text: token.slice(2, -2), bold: true });
    } else if (token.startsWith('`')) {
      spans.push({ text: token.slice(1, -1), code: true });
    } else if (token.startsWith('~~')) {
      spans.push({ text: token.slice(2, -2), strike: true });
    } else if (token.startsWith('*') || token.startsWith('_')) {
      spans.push({ text: token.slice(1, -1), italic: true });
    }
    lastIndex = tokenRegex.lastIndex;
  }

  if (lastIndex < cleaned.length) {
    spans.push({ text: cleaned.slice(lastIndex) });
  }

  return spans.length > 0 ? spans : [{ text: '' }];
}

/**
 * Parses multi-line text / Markdown into structured layout blocks
 */
function parseContentBlocks(content: string): ParsedBlock[] {
  const lines = (content || '').replace(/\r\n/g, '\n').split('\n');
  const blocks: ParsedBlock[] = [];

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();

    if (!trimmed) {
      // Collapse consecutive spacers
      if (blocks.length > 0 && blocks[blocks.length - 1].type !== 'spacer') {
        blocks.push({ type: 'spacer', spans: [] });
      }
      continue;
    }

    if (/^(?:---|\*\*\*|___)$/.test(trimmed)) {
      blocks.push({ type: 'divider', spans: [] });
      continue;
    }

    const headingMatch = trimmed.match(/^(#{1,3})\s+(.+)$/);
    if (headingMatch) {
      blocks.push({
        type: 'heading',
        level: headingMatch[1].length,
        spans: parseInlineSpans(headingMatch[2]),
      });
      continue;
    }

    const quoteMatch = trimmed.match(/^>\s*(.+)$/);
    if (quoteMatch) {
      blocks.push({
        type: 'quote',
        spans: parseInlineSpans(quoteMatch[1]),
      });
      continue;
    }

    const checklistMatch = trimmed.match(/^[-*]\s+\[([ xX])\]\s+(.+)$/);
    if (checklistMatch) {
      const checked = checklistMatch[1].toLowerCase() === 'x';
      blocks.push({
        type: 'bullet',
        prefix: checked ? '☑' : '☐',
        spans: parseInlineSpans(checklistMatch[2]),
      });
      continue;
    }

    const bulletMatch = trimmed.match(/^(?:[-*•])\s+(.+)$/);
    if (bulletMatch) {
      blocks.push({
        type: 'bullet',
        prefix: '•',
        spans: parseInlineSpans(bulletMatch[1]),
      });
      continue;
    }

    const numMatch = trimmed.match(/^(\d+[.)])\s+(.+)$/);
    if (numMatch) {
      blocks.push({
        type: 'numbered',
        prefix: numMatch[1],
        spans: parseInlineSpans(numMatch[2]),
      });
      continue;
    }

    blocks.push({
      type: 'paragraph',
      spans: parseInlineSpans(trimmed),
    });
  }

  // Strip trailing spacers
  while (blocks.length > 0 && blocks[blocks.length - 1].type === 'spacer') {
    blocks.pop();
  }

  return blocks;
}

interface PositionedLine {
  blockType: ParsedBlock['type'];
  level?: number;
  prefix?: string;
  segments: Array<{
    text: string;
    bold?: boolean;
    italic?: boolean;
    code?: boolean;
    strike?: boolean;
    width: number;
  }>;
  lineHeight: number;
  marginTop: number;
  isFirstLineOfBlock: boolean;
}

function getCanvasFont(
  baseFont: string,
  monoFont: string,
  size: number,
  opts: { bold?: boolean; italic?: boolean; code?: boolean }
): string {
  if (opts.code) {
    return `500 ${Math.round(size * 0.9)}px ${monoFont}`;
  }
  const weight = opts.bold ? '700' : '400';
  const style = opts.italic ? 'italic ' : '';
  return `${style}${weight} ${size}px ${baseFont}`;
}

/**
 * Wraps structured blocks into measured lines for pagination & drawing
 */
function layoutBlocks(
  ctx: CanvasRenderingContext2D,
  blocks: ParsedBlock[],
  maxWidth: number,
  baseFontSize: number,
  baseFont: string,
  monoFont: string
): PositionedLine[] {
  const lines: PositionedLine[] = [];

  for (const block of blocks) {
    if (block.type === 'spacer') {
      lines.push({
        blockType: 'spacer',
        segments: [],
        lineHeight: Math.round(baseFontSize * 0.6),
        marginTop: 0,
        isFirstLineOfBlock: true,
      });
      continue;
    }

    if (block.type === 'divider') {
      lines.push({
        blockType: 'divider',
        segments: [],
        lineHeight: 22,
        marginTop: 8,
        isFirstLineOfBlock: true,
      });
      continue;
    }

    const isHeading = block.type === 'heading';
    const fontSize = isHeading
      ? block.level === 1
        ? Math.round(baseFontSize * 1.32)
        : Math.round(baseFontSize * 1.15)
      : block.type === 'quote'
      ? Math.round(baseFontSize * 0.96)
      : baseFontSize;

    const lineHeight = Math.round(fontSize * 1.46);
    const indent =
      block.type === 'bullet' || block.type === 'numbered'
        ? 36
        : block.type === 'quote'
        ? 26
        : 0;
    const availableWidth = maxWidth - indent;

    // Flatten spans into word tokens preserving styling
    const wordTokens: Array<{
      text: string;
      bold?: boolean;
      italic?: boolean;
      code?: boolean;
      strike?: boolean;
    }> = [];

    for (const span of block.spans) {
      const parts = span.text.split(/(\s+)/);
      for (const part of parts) {
        if (!part) continue;
        wordTokens.push({
          text: part,
          bold: span.bold || isHeading,
          italic: span.italic || block.type === 'quote',
          code: span.code,
          strike: span.strike,
        });
      }
    }

    let currentSegments: PositionedLine['segments'] = [];
    let currentLineWidth = 0;
    let isFirst = true;

    const pushLine = () => {
      lines.push({
        blockType: block.type,
        level: block.level,
        prefix: isFirst ? block.prefix : undefined,
        segments: currentSegments,
        lineHeight,
        marginTop: isFirst && isHeading ? 8 : 0,
        isFirstLineOfBlock: isFirst,
      });
      currentSegments = [];
      currentLineWidth = 0;
      isFirst = false;
    };

    for (const token of wordTokens) {
      const isWhitespace = /^\s+$/.test(token.text);
      if (isWhitespace && currentSegments.length === 0) {
        continue;
      }

      ctx.font = getCanvasFont(baseFont, monoFont, fontSize, token);
      const tokenWidth = ctx.measureText(token.text).width;

      if (currentLineWidth + tokenWidth > availableWidth && currentSegments.length > 0 && !isWhitespace) {
        pushLine();
      }

      // Break single ultra-long words if wider than availableWidth
      if (tokenWidth > availableWidth && !isWhitespace) {
        let chunk = '';
        for (const ch of token.text) {
          const nextChunk = chunk + ch;
          const nextW = ctx.measureText(nextChunk).width;
          if (currentLineWidth + nextW > availableWidth && chunk.length > 0) {
            currentSegments.push({ ...token, text: chunk, width: ctx.measureText(chunk).width });
            pushLine();
            chunk = ch;
          } else {
            chunk = nextChunk;
          }
        }
        if (chunk) {
          const w = ctx.measureText(chunk).width;
          currentSegments.push({ ...token, text: chunk, width: w });
          currentLineWidth += w;
        }
        continue;
      }

      if (!(isWhitespace && currentSegments.length === 0)) {
        currentSegments.push({ ...token, width: tokenWidth });
        currentLineWidth += tokenWidth;
      }
    }

    if (currentSegments.length > 0 || isFirst) {
      pushLine();
    }
  }

  return lines;
}

function paginateLines(lines: PositionedLine[], maxPageHeight: number): PositionedLine[][] {
  if (lines.length === 0) return [[]];

  const pages: PositionedLine[][] = [];
  let currentPage: PositionedLine[] = [];
  let currentHeight = 0;

  for (const line of lines) {
    // Skip leading spacer on a brand-new page
    if (currentPage.length === 0 && line.blockType === 'spacer') {
      continue;
    }

    const needed = line.lineHeight + line.marginTop;
    if (currentHeight + needed > maxPageHeight && currentPage.length > 0) {
      // Trim trailing spacer from previous page
      while (currentPage.length > 0 && currentPage[currentPage.length - 1].blockType === 'spacer') {
        currentPage.pop();
      }
      pages.push(currentPage);
      currentPage = [];
      currentHeight = 0;

      if (line.blockType === 'spacer') continue;
    }

    currentPage.push(line);
    currentHeight += needed;
  }

  if (currentPage.length > 0) {
    pages.push(currentPage);
  }

  return pages.length > 0 ? pages : [[]];
}

/**
 * Auto-scales font size down until parsed blocks fit on a single slide,
 * appending an ellipsis on the final visible line only if the minimum font size still overflows.
 */
function fitBlocksToSinglePage(
  ctx: CanvasRenderingContext2D,
  blocks: ParsedBlock[],
  maxWidth: number,
  maxPageHeight: number,
  startFontSize: number,
  minFontSize: number,
  baseFont: string,
  monoFont: string
): { pageLines: PositionedLine[]; fontSize: number } {
  for (let size = startFontSize; size >= minFontSize; size--) {
    const lines = layoutBlocks(ctx, blocks, maxWidth, size, baseFont, monoFont);
    const pages = paginateLines(lines, maxPageHeight);
    if (pages.length <= 1) {
      return { pageLines: pages[0] || [], fontSize: size };
    }
  }

  const fallbackLines = layoutBlocks(ctx, blocks, maxWidth, minFontSize, baseFont, monoFont);
  const pages = paginateLines(fallbackLines, maxPageHeight);
  const firstPage = (pages[0] || []).slice();
  if (pages.length > 1 && firstPage.length > 0) {
    const lastLine = firstPage[firstPage.length - 1];
    ctx.font = getCanvasFont(baseFont, monoFont, minFontSize, {});
    const ellipsisWidth = ctx.measureText(' ...').width;
    lastLine.segments = [
      ...lastLine.segments,
      { text: ' ...', width: ellipsisWidth },
    ];
  }
  return { pageLines: firstPage, fontSize: minFontSize };
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawLinesOnCanvas(
  ctx: CanvasRenderingContext2D,
  lines: PositionedLine[],
  startX: number,
  startY: number,
  maxWidth: number,
  baseFontSize: number,
  baseFont: string,
  monoFont: string,
  theme: {
    textColor: string;
    headingColor: string;
    accentColor: string;
    quoteBarColor: string;
    codeBg: string;
    codeColor: string;
    dividerColor: string;
  }
) {
  let y = startY;

  for (const line of lines) {
    y += line.marginTop;

    if (line.blockType === 'spacer') {
      y += line.lineHeight;
      continue;
    }

    if (line.blockType === 'divider') {
      ctx.save();
      ctx.strokeStyle = theme.dividerColor;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(startX, y + line.lineHeight / 2);
      ctx.lineTo(startX + maxWidth, y + line.lineHeight / 2);
      ctx.stroke();
      ctx.restore();
      y += line.lineHeight;
      continue;
    }

    const isHeading = line.blockType === 'heading';
    const fontSize = isHeading
      ? line.level === 1
        ? Math.round(baseFontSize * 1.32)
        : Math.round(baseFontSize * 1.15)
      : line.blockType === 'quote'
      ? Math.round(baseFontSize * 0.96)
      : baseFontSize;

    const indent =
      line.blockType === 'bullet' || line.blockType === 'numbered'
        ? 36
        : line.blockType === 'quote'
        ? 26
        : 0;

    // Quote left bar
    if (line.blockType === 'quote') {
      ctx.save();
      ctx.fillStyle = theme.quoteBarColor;
      ctx.fillRect(startX + 4, y + 4, 5, line.lineHeight - 6);
      ctx.restore();
    }

    // Bullet / Number prefix
    if (line.prefix) {
      ctx.save();
      ctx.font = `700 ${fontSize}px ${baseFont}`;
      ctx.fillStyle = theme.accentColor;
      ctx.textBaseline = 'top';
      ctx.fillText(line.prefix, startX + 2, y + 2);
      ctx.restore();
    }

    let x = startX + indent;
    const textY = y + Math.round((line.lineHeight - fontSize) * 0.25);

    for (const seg of line.segments) {
      ctx.save();
      ctx.font = getCanvasFont(baseFont, monoFont, fontSize, seg);
      ctx.textBaseline = 'top';

      if (seg.code) {
        const padX = 6;
        const padY = 2;
        ctx.fillStyle = theme.codeBg;
        drawRoundedRect(ctx, x - 1, textY - padY, seg.width + padX, fontSize + padY * 2, 6);
        ctx.fill();
        ctx.fillStyle = theme.codeColor;
        ctx.fillText(seg.text, x + 2, textY);
      } else {
        ctx.fillStyle = isHeading ? theme.headingColor : theme.textColor;
        ctx.fillText(seg.text, x, textY);
      }

      if (seg.strike) {
        ctx.strokeStyle = theme.textColor;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x, textY + fontSize * 0.52);
        ctx.lineTo(x + seg.width, textY + fontSize * 0.52);
        ctx.stroke();
      }
      ctx.restore();

      x += seg.width;
    }

    y += line.lineHeight;
  }
}

async function loadCorsSafeImage(src?: string): Promise<HTMLImageElement | null> {
  if (!src) return null;
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    const timer = setTimeout(() => resolve(null), 2200);
    img.onload = () => {
      clearTimeout(timer);
      resolve(img);
    };
    img.onerror = () => {
      clearTimeout(timer);
      resolve(null);
    };
    img.src = src;
  });
}

function drawAvatar(
  ctx: CanvasRenderingContext2D,
  avatarImg: HTMLImageElement | null,
  authorName: string,
  cx: number,
  cy: number,
  radius: number,
  accentHex: string,
  portraitEffect: boolean = false
) {
  if (portraitEffect) {
    // Soft luminous portrait halo + studio depth shadow around avatar
    ctx.save();
    const glow = ctx.createRadialGradient(cx, cy, radius * 0.65, cx, cy, radius * 1.65);
    glow.addColorStop(0, `${accentHex}55`);
    glow.addColorStop(1, `${accentHex}00`);
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(cx, cy, radius * 1.65, 0, Math.PI * 2);
    ctx.fill();

    ctx.shadowColor = 'rgba(0, 0, 0, 0.25)';
    ctx.shadowBlur = 16;
    ctx.shadowOffsetY = 4;
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(cx, cy, radius + 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.closePath();
  ctx.clip();

  if (avatarImg) {
    ctx.drawImage(avatarImg, cx - radius, cy - radius, radius * 2, radius * 2);
  } else {
    ctx.fillStyle = accentHex;
    ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);

    const initials = (authorName || 'OT')
      .trim()
      .split(/\s+/)
      .map((n) => n[0])
      .join('')
      .slice(0, 2)
      .toUpperCase();

    ctx.fillStyle = '#FFFFFF';
    ctx.font = `700 ${Math.round(radius * 0.78)}px Inter, system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(initials || 'OT', cx, cy + 2);
  }
  ctx.restore();

  // Ring border
  ctx.save();
  ctx.strokeStyle = portraitEffect ? accentHex : `${accentHex}55`;
  ctx.lineWidth = portraitEffect ? 3.5 : 2.5;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawSlideBackdrop(
  ctx: CanvasRenderingContext2D,
  slideW: number,
  slideH: number,
  theme: CarouselThemePalette,
  style: CarouselStyleOptions,
  reverseGradient: boolean
) {
  ctx.fillStyle = theme.canvasBg;
  ctx.fillRect(0, 0, slideW, slideH);

  // Portrait Spotlight & Studio Vignette effect
  if (style.portraitEffect) {
    const spotlight = ctx.createRadialGradient(
      slideW / 2,
      slideH * 0.36,
      slideW * 0.08,
      slideW / 2,
      slideH * 0.45,
      slideW * 0.78
    );
    if (theme.isDark) {
      spotlight.addColorStop(0, `${theme.topGradientStart}24`);
      spotlight.addColorStop(0.6, 'rgba(15, 23, 42, 0.0)');
      spotlight.addColorStop(1, 'rgba(2, 6, 23, 0.55)');
    } else {
      spotlight.addColorStop(0, 'rgba(255, 255, 255, 0.72)');
      spotlight.addColorStop(0.62, 'rgba(255, 255, 255, 0.0)');
      spotlight.addColorStop(1, 'rgba(28, 25, 23, 0.11)');
    }
    ctx.fillStyle = spotlight;
    ctx.fillRect(0, 0, slideW, slideH);
  }

  // Surface texture
  if (style.backgroundTexture === 'dots') {
    ctx.fillStyle = theme.patternColor;
    for (let gx = 28; gx < slideW; gx += 28) {
      for (let gy = 28; gy < slideH; gy += 28) {
        ctx.fillRect(gx, gy, 1.6, 1.6);
      }
    }
  } else if (style.backgroundTexture === 'grid') {
    ctx.save();
    ctx.strokeStyle = theme.patternColor;
    ctx.lineWidth = 1;
    for (let gx = 36; gx < slideW; gx += 36) {
      ctx.beginPath();
      ctx.moveTo(gx, 0);
      ctx.lineTo(gx, slideH);
      ctx.stroke();
    }
    for (let gy = 36; gy < slideH; gy += 36) {
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.lineTo(slideW, gy);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Top accent gradient bar
  const grad = ctx.createLinearGradient(0, 0, slideW, 0);
  grad.addColorStop(0, reverseGradient ? theme.topGradientEnd : theme.topGradientStart);
  grad.addColorStop(1, reverseGradient ? theme.topGradientStart : theme.topGradientEnd);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, slideW, 14);

  // Outer editorial border frame
  if (style.addBorder) {
    ctx.save();
    ctx.strokeStyle = theme.frameBorderColor;
    ctx.lineWidth = 3;
    drawRoundedRect(ctx, 22, 24, slideW - 44, slideH - 46, 26);
    ctx.stroke();

    ctx.strokeStyle = `${reverseGradient ? theme.rawAccent : theme.polishedAccent}44`;
    ctx.lineWidth = 1.5;
    drawRoundedRect(ctx, 30, 32, slideW - 60, slideH - 62, 20);
    ctx.stroke();
    ctx.restore();
  }
}

function drawTopSwitchBar(
  ctx: CanvasRenderingContext2D,
  slideW: number,
  activeSide: 'polished' | 'raw',
  pageNum: number,
  totalSlides: number,
  theme: CarouselThemePalette,
  sansFont: string,
  monoFont: string
) {
  ctx.fillStyle = theme.switchBarBg;
  drawRoundedRect(ctx, 60, 44, slideW - 120, 74, 18);
  ctx.fill();
  ctx.strokeStyle = theme.switchBarBorder;
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';

  if (activeSide === 'polished') {
    ctx.fillStyle = theme.polishedAccent;
    drawRoundedRect(ctx, 70, 54, 365, 54, 12);
    ctx.fill();

    ctx.fillStyle = '#FFFFFF';
    ctx.font = `700 21px ${sansFont}`;
    ctx.fillText('1. AI Polished Post', 70 + 365 / 2, 81);

    ctx.fillStyle = theme.switchInactiveText;
    ctx.font = `600 20px ${sansFont}`;
    ctx.fillText('2. Original Human Thinking  →', 661, 81);
  } else {
    ctx.fillStyle = theme.switchInactiveText;
    ctx.font = `600 20px ${sansFont}`;
    ctx.fillText('←  1. AI Polished Post', 248, 81);

    ctx.fillStyle = theme.rawActiveBg;
    drawRoundedRect(ctx, 434, 54, 440, 54, 12);
    ctx.fill();

    ctx.fillStyle = '#FFFFFF';
    ctx.font = `700 21px ${sansFont}`;
    ctx.fillText('2. Original Human Thinking', 434 + 440 / 2, 81);
  }

  // Slide Counter Badge on right
  ctx.fillStyle = activeSide === 'raw' ? theme.rawBadgeBg : theme.counterBg;
  drawRoundedRect(ctx, 886, 61, 118, 40, 20);
  ctx.fill();
  ctx.fillStyle = activeSide === 'raw' ? theme.rawBadgeText : theme.counterText;
  ctx.font = `700 18px ${monoFont}`;
  ctx.fillText(`${pageNum} / ${totalSlides}`, 945, 81);
  ctx.textAlign = 'left';
}

function drawSwipeFooter(
  ctx: CanvasRenderingContext2D,
  slideW: number,
  footerY: number,
  label: string,
  showArrowButton: boolean,
  bgColor: string,
  borderColor: string | null,
  textColor: string,
  sansFont: string
) {
  const barW = slideW - 120;
  const barH = 76;
  const centerY = footerY + barH / 2;

  ctx.fillStyle = bgColor;
  drawRoundedRect(ctx, 60, footerY, barW, barH, 18);
  ctx.fill();

  if (borderColor) {
    ctx.strokeStyle = borderColor;
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  ctx.fillStyle = textColor;
  ctx.font = `700 22px ${sansFont}`;
  ctx.textBaseline = 'middle';

  if (showArrowButton) {
    ctx.textAlign = 'left';
    ctx.fillText(label, 96, centerY);

    // Pill "Swipe →" tactile button on right edge
    const pillW = 148;
    const pillH = 46;
    const pillX = 60 + barW - pillW - 16;
    const pillY = centerY - pillH / 2;

    ctx.save();
    ctx.fillStyle = borderColor ? textColor : 'rgba(255, 255, 255, 0.22)';
    drawRoundedRect(ctx, pillX, pillY, pillW, pillH, 12);
    ctx.fill();
    ctx.fillStyle = borderColor ? bgColor : '#FFFFFF';
    ctx.font = `700 19px ${sansFont}`;
    ctx.textAlign = 'center';
    ctx.fillText('Swipe  →', pillX + pillW / 2, centerY + 1);
    ctx.restore();
  } else {
    ctx.textAlign = 'center';
    ctx.fillText(label, slideW / 2, centerY);
  }
  ctx.textAlign = 'left';
}

function createHiResCanvas(
  slideW: number = SLIDE_W,
  slideH: number = SLIDE_H
): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(slideW * SCALE);
  canvas.height = Math.round(slideH * SCALE);
  const ctx = canvas.getContext('2d')!;
  ctx.scale(SCALE, SCALE);
  return { canvas, ctx };
}

/**
 * Renders carousel slides (Polished + Raw Human Origin, auto-paginated if long)
 * as high-resolution PNG Data URLs for LinkedIn PDF or X multi-image carousels.
 */
export async function renderCarouselSlides(
  post: PostData,
  options: CarouselRenderOptions = {}
): Promise<CarouselSlide[]> {
  const platform: CarouselPlatform = options.platform ?? 'linkedin';
  const aspect: CarouselAspect = options.aspect ?? '4:5';
  const style: CarouselStyleOptions = {
    ...DEFAULT_CAROUSEL_STYLE,
    ...(options.style || {}),
  };
  const theme = CAROUSEL_THEMES[style.themeId] || CAROUSEL_THEMES.editorial;

  const slideW = SLIDE_W;
  const slideH = aspect === '1:1' ? 1080 : SLIDE_H;
  const forceTwoSlides = platform === 'x';

  if (typeof document !== 'undefined' && document.fonts?.ready) {
    await document.fonts.ready;
  }

  const avatarImg = style.showAuthorHeader ? await loadCorsSafeImage(post.authorAvatar) : null;

  const sansFont = 'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  const serifFont = 'Merriweather, Georgia, serif';
  const monoFont = '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace';

  // Dynamic vertical geometry responding smoothly to visibility toggles
  const topBlockEnd = style.showTopSwitchBar ? 142 : 52;
  const footerY = slideH - 128;
  const polishedCardTop = style.showAuthorHeader ? topBlockEnd + 144 : topBlockEnd;
  const cardBottom = style.showSwipeButton ? footerY - 28 : slideH - 54;
  const polishedCardH = cardBottom - polishedCardTop;

  const rawCardTop = topBlockEnd;
  const rawCardH = cardBottom - rawCardTop;

  const hasTags = style.showTags && Boolean(post.tags && post.tags.length > 0);
  const tagsReserve = hasTags ? 42 : 0;
  const tagsY = cardBottom - 26;

  // Measure & paginate Polished content
  const { ctx: measureCtx } = createHiResCanvas(slideW, slideH);

  const polishedBlocks = parseContentBlocks(post.polishedContent || '(No polished content yet)');
  const polishedTitle =
    style.showTitle && post.title?.trim() && post.title.trim() !== post.id ? post.title.trim() : '';

  const isLongPolished = (post.polishedContent || '').length > 900;
  const initialPolishedFontSize =
    aspect === '1:1' ? (isLongPolished ? 22 : 24) : isLongPolished ? 25 : 28;
  const polishedTextMaxWidth = slideW - 200;
  const polishedTitleHeight = polishedTitle ? 78 : 0;
  const polishedBodyAreaHeight = Math.max(
    220,
    polishedCardH - 84 - polishedTitleHeight - tagsReserve
  );

  let polishedFontSize = initialPolishedFontSize;
  let polishedPages: PositionedLine[][];
  if (forceTwoSlides) {
    const fitted = fitBlocksToSinglePage(
      measureCtx,
      polishedBlocks,
      polishedTextMaxWidth,
      polishedBodyAreaHeight,
      initialPolishedFontSize,
      15,
      sansFont,
      monoFont
    );
    polishedFontSize = fitted.fontSize;
    polishedPages = [fitted.pageLines];
  } else {
    const polishedLines = layoutBlocks(
      measureCtx,
      polishedBlocks,
      polishedTextMaxWidth,
      polishedFontSize,
      sansFont,
      monoFont
    );
    polishedPages = paginateLines(polishedLines, polishedBodyAreaHeight);
  }

  // Measure & paginate Raw Human Thinking content
  const rawBlocks = parseContentBlocks(post.rawContent || '(No raw thoughts captured yet)');
  const isLongRaw = (post.rawContent || '').length > 950;
  const initialRawFontSize = aspect === '1:1' ? (isLongRaw ? 20 : 22) : isLongRaw ? 22 : 24;
  const rawTextMaxWidth = slideW - 200;
  const rawHeaderOffset = style.showRawMetadata ? 194 : 122;
  const rawBodyAreaHeight = Math.max(240, rawCardH - rawHeaderOffset - 26);

  let rawFontSize = initialRawFontSize;
  let rawPages: PositionedLine[][];
  if (forceTwoSlides) {
    const fittedRaw = fitBlocksToSinglePage(
      measureCtx,
      rawBlocks,
      rawTextMaxWidth,
      rawBodyAreaHeight,
      initialRawFontSize,
      14,
      monoFont,
      monoFont
    );
    rawFontSize = fittedRaw.fontSize;
    rawPages = [fittedRaw.pageLines];
  } else {
    const rawLines = layoutBlocks(
      measureCtx,
      rawBlocks,
      rawTextMaxWidth,
      rawFontSize,
      monoFont,
      monoFont
    );
    rawPages = paginateLines(rawLines, rawBodyAreaHeight);
  }

  const totalSlides = polishedPages.length + rawPages.length;
  const slides: CarouselSlide[] = [];

  // ----------------------------------------------------------------------
  // RENDER POLISHED SLIDE(S)
  // ----------------------------------------------------------------------
  polishedPages.forEach((pageLines, idx) => {
    const pageNum = idx + 1;
    const { canvas, ctx } = createHiResCanvas(slideW, slideH);

    drawSlideBackdrop(ctx, slideW, slideH, theme, style, false);

    if (style.showTopSwitchBar) {
      drawTopSwitchBar(ctx, slideW, 'polished', pageNum, totalSlides, theme, sansFont, monoFont);
    }

    // Optional Author Header Card
    if (style.showAuthorHeader) {
      ctx.save();
      if (style.cardShadow) {
        ctx.shadowColor = theme.isDark ? 'rgba(0, 0, 0, 0.35)' : 'rgba(28, 25, 23, 0.05)';
        ctx.shadowBlur = 16;
        ctx.shadowOffsetY = 5;
      }
      ctx.fillStyle = theme.polishedCardBg;
      drawRoundedRect(ctx, 60, topBlockEnd, slideW - 120, 120, 20);
      ctx.fill();
      ctx.restore();

      ctx.strokeStyle = theme.polishedCardBorder;
      ctx.lineWidth = 2;
      drawRoundedRect(ctx, 60, topBlockEnd, slideW - 120, 120, 20);
      ctx.stroke();

      drawAvatar(
        ctx,
        avatarImg,
        post.authorName,
        126,
        topBlockEnd + 60,
        38,
        theme.polishedAccent,
        style.portraitEffect
      );

      ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = theme.polishedTitleColor;
      ctx.font = `700 28px ${sansFont}`;
      ctx.fillText(post.authorName || 'Author', 184, topBlockEnd + 52);

      if (post.authorHandle) {
        const nameWidth = ctx.measureText(post.authorName || 'Author').width;
        ctx.fillStyle = theme.polishedMutedColor;
        ctx.font = `500 20px ${monoFont}`;
        ctx.fillText(post.authorHandle, Math.min(198 + nameWidth, 720), topBlockEnd + 52);
      }

      if (post.authorTitle) {
        ctx.fillStyle = theme.polishedMutedColor;
        ctx.font = `400 20px ${sansFont}`;
        let headline = post.authorTitle;
        while (headline.length > 10 && ctx.measureText(headline).width > 740) {
          headline = headline.slice(0, -4) + '...';
        }
        ctx.fillText(headline, 184, topBlockEnd + 88);
      }
    }

    // Main Content Card
    ctx.save();
    if (style.cardShadow) {
      ctx.shadowColor = theme.isDark ? 'rgba(0, 0, 0, 0.4)' : 'rgba(28, 25, 23, 0.06)';
      ctx.shadowBlur = 24;
      ctx.shadowOffsetY = 8;
    }
    ctx.fillStyle = theme.polishedCardBg;
    drawRoundedRect(ctx, 60, polishedCardTop, slideW - 120, polishedCardH, 24);
    ctx.fill();
    ctx.restore();

    ctx.strokeStyle = theme.polishedCardBorder;
    ctx.lineWidth = 2;
    drawRoundedRect(ctx, 60, polishedCardTop, slideW - 120, polishedCardH, 24);
    ctx.stroke();

    // Left accent stripe inside card
    if (style.showLeftAccentStripe) {
      ctx.fillStyle = theme.polishedAccent;
      drawRoundedRect(ctx, 60, polishedCardTop, 10, polishedCardH, 4);
      ctx.fill();
    }

    let bodyStartY = polishedCardTop + 48;

    // Optional Post Title on first page
    if (idx === 0 && polishedTitle) {
      ctx.fillStyle = theme.polishedTitleColor;
      ctx.font = `700 32px ${serifFont}`;
      ctx.textBaseline = 'top';
      let titleText = polishedTitle;
      while (titleText.length > 8 && ctx.measureText(titleText).width > polishedTextMaxWidth) {
        titleText = titleText.slice(0, -4) + '...';
      }
      ctx.fillText(titleText, 104, bodyStartY);
      bodyStartY += 54;

      ctx.strokeStyle = theme.polishedDividerColor;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(104, bodyStartY);
      ctx.lineTo(slideW - 96, bodyStartY);
      ctx.stroke();
      bodyStartY += 24;
    }

    drawLinesOnCanvas(
      ctx,
      pageLines,
      104,
      bodyStartY,
      polishedTextMaxWidth,
      polishedFontSize,
      sansFont,
      monoFont,
      {
        textColor: theme.polishedTextColor,
        headingColor: theme.polishedHeadingColor,
        accentColor: theme.polishedAccent,
        quoteBarColor: theme.polishedAccent,
        codeBg: theme.polishedCodeBg,
        codeColor: theme.polishedCodeColor,
        dividerColor: theme.polishedDividerColor,
      }
    );

    // Optional Tags strip at bottom of content card (on last polished page)
    if (idx === polishedPages.length - 1 && hasTags) {
      ctx.font = `600 19px ${sansFont}`;
      ctx.fillStyle = theme.polishedHeadingColor;
      ctx.textBaseline = 'bottom';
      const tagsStr = post.tags.slice(0, 5).join('   ');
      ctx.fillText(tagsStr, 104, tagsY);
    }

    // Optional Bottom Call-to-Flip Swipe Footer
    if (style.showSwipeButton) {
      const footerText =
        idx < polishedPages.length - 1
          ? 'Continue reading AI Polished Post'
          : platform === 'x'
          ? 'Next image: Unfiltered human draft'
          : 'Next slide: Unfiltered human draft';

      drawSwipeFooter(
        ctx,
        slideW,
        footerY,
        footerText,
        true,
        theme.polishedFooterBg,
        null,
        theme.polishedFooterText,
        sansFont
      );
    }

    slides.push({
      dataUrl: canvas.toDataURL('image/png'),
      label: polishedPages.length > 1 ? `AI Polished Post (${idx + 1}/${polishedPages.length})` : 'AI Polished Post',
      kind: 'polished',
      pageNumber: pageNum,
      width: slideW,
      height: slideH,
    });
  });

  // ----------------------------------------------------------------------
  // RENDER RAW HUMAN THINKING SLIDE(S) — STUDIO PANE AESTHETIC
  // ----------------------------------------------------------------------
  rawPages.forEach((pageLines, idx) => {
    const pageNum = polishedPages.length + idx + 1;
    const { canvas, ctx } = createHiResCanvas(slideW, slideH);

    drawSlideBackdrop(ctx, slideW, slideH, theme, style, true);

    if (style.showTopSwitchBar) {
      drawTopSwitchBar(ctx, slideW, 'raw', pageNum, totalSlides, theme, sansFont, monoFont);
    }

    // Studio Right Pane Card
    ctx.save();
    if (style.cardShadow) {
      ctx.shadowColor = theme.isDark ? 'rgba(0, 0, 0, 0.4)' : 'rgba(28, 25, 23, 0.06)';
      ctx.shadowBlur = 24;
      ctx.shadowOffsetY = 8;
    }
    ctx.fillStyle = theme.rawCardBg;
    drawRoundedRect(ctx, 60, rawCardTop, slideW - 120, rawCardH, 24);
    ctx.fill();
    ctx.restore();

    ctx.strokeStyle = theme.rawCardBorder;
    ctx.lineWidth = 2;
    drawRoundedRect(ctx, 60, rawCardTop, slideW - 120, rawCardH, 24);
    ctx.stroke();

    // Left accent stripe inside card
    if (style.showLeftAccentStripe) {
      ctx.fillStyle = theme.rawAccent;
      drawRoundedRect(ctx, 60, rawCardTop, 10, rawCardH, 4);
      ctx.fill();
    }

    // Studio Pane Card Header
    ctx.fillStyle = theme.rawBadgeBg;
    drawRoundedRect(ctx, 100, rawCardTop + 28, 48, 48, 12);
    ctx.fill();
    ctx.strokeStyle = theme.rawBadgeBorder;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.font = `24px ${sansFont}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('🧠', 124, rawCardTop + 53);
    ctx.textAlign = 'left';

    ctx.textBaseline = 'top';
    ctx.fillStyle = theme.rawHeaderTitleColor;
    ctx.font = `700 21px ${sansFont}`;
    ctx.fillText('ORIGINAL HUMAN THINKING', 164, rawCardTop + 31);

    ctx.fillStyle = theme.rawHeaderSubColor;
    ctx.font = `400 17px ${sansFont}`;
    ctx.fillText('Raw notes, mind maps, drafts & resources', 164, rawCardTop + 59);

    // Unedited draft pill on top right
    ctx.fillStyle = theme.rawBadgeBg;
    drawRoundedRect(ctx, slideW - 238, rawCardTop + 34, 142, 34, 10);
    ctx.fill();
    ctx.strokeStyle = theme.rawBadgeBorder;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = theme.rawBadgeText;
    ctx.font = `600 15px ${sansFont}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Unedited draft', slideW - 167, rawCardTop + 51);
    ctx.textAlign = 'left';

    // Header divider
    ctx.strokeStyle = theme.rawDividerColor;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(100, rawCardTop + 94);
    ctx.lineTo(slideW - 96, rawCardTop + 94);
    ctx.stroke();

    // Optional Context Origin Inputs Strip (matching Studio Pane)
    if (style.showRawMetadata) {
      const stripY = rawCardTop + 112;
      const stripCenterY = stripY + 27;

      ctx.fillStyle = theme.rawMetaBg;
      drawRoundedRect(ctx, 100, stripY, slideW - 196, 54, 14);
      ctx.fill();
      ctx.strokeStyle = theme.rawMetaBorder;
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Minimal clock icon
      ctx.save();
      ctx.strokeStyle = theme.rawAccent;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(124, stripCenterY, 9, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(124, stripCenterY - 5);
      ctx.lineTo(124, stripCenterY);
      ctx.lineTo(128, stripCenterY + 3);
      ctx.stroke();
      ctx.restore();

      const originDateText = post.rawNoteDate?.trim() || 'Captured raw draft';
      ctx.fillStyle = theme.rawMetaText;
      ctx.font = `600 17px ${monoFont}`;
      ctx.textBaseline = 'middle';
      ctx.fillText(originDateText, 144, stripCenterY);

      const dateWidth = ctx.measureText(originDateText).width;
      const rawContext = post.rawNoteContext?.trim();
      if (rawContext) {
        const contextStartX = 144 + dateWidth + 24;
        const maxContextW = slideW - 116 - contextStartX;
        if (maxContextW > 120) {
          ctx.fillStyle = theme.rawAccent;
          ctx.font = `600 17px ${sansFont}`;
          ctx.fillText('•', contextStartX, stripCenterY);

          ctx.fillStyle = theme.rawMetaSubText;
          ctx.font = `italic 17px ${sansFont}`;
          let contextDisplay = rawContext;
          while (
            contextDisplay.length > 8 &&
            ctx.measureText(contextDisplay).width > maxContextW - 22
          ) {
            contextDisplay = contextDisplay.slice(0, -4) + '...';
          }
          ctx.fillText(contextDisplay, contextStartX + 18, stripCenterY);
        }
      }
    }

    // Raw Content Body
    drawLinesOnCanvas(
      ctx,
      pageLines,
      100,
      rawCardTop + rawHeaderOffset,
      rawTextMaxWidth,
      rawFontSize,
      monoFont,
      monoFont,
      {
        textColor: theme.rawTextColor,
        headingColor: theme.rawHeadingColor,
        accentColor: theme.rawActiveBg,
        quoteBarColor: theme.rawAccent,
        codeBg: theme.rawCodeBg,
        codeColor: theme.rawCodeColor,
        dividerColor: theme.rawDividerColor,
      }
    );

    // Optional Bottom Editorial Footer
    if (style.showSwipeButton) {
      const hasMoreRaw = idx < rawPages.length - 1;
      const rawFooter = hasMoreRaw
        ? 'Continue reading raw notes'
        : `Original Thinking  •  ${post.authorName || 'Author'}${post.authorHandle ? ` (${post.authorHandle})` : ''}`;

      drawSwipeFooter(
        ctx,
        slideW,
        footerY,
        rawFooter,
        hasMoreRaw,
        theme.rawFooterBg,
        theme.rawFooterBorder,
        theme.rawFooterText,
        sansFont
      );
    }

    slides.push({
      dataUrl: canvas.toDataURL('image/png'),
      label: rawPages.length > 1 ? `Original Human Thinking (${idx + 1}/${rawPages.length})` : 'Original Human Thinking',
      kind: 'raw',
      pageNumber: pageNum,
      width: slideW,
      height: slideH,
    });
  });

  return slides;
}

/**
 * Renders 4:5 (1080x1350) carousel slides for LinkedIn PDF Document posts.
 */
export async function renderLinkedInCarouselSlides(
  post: PostData,
  style?: Partial<CarouselStyleOptions>
): Promise<CarouselSlide[]> {
  return renderCarouselSlides(post, { platform: 'linkedin', aspect: '4:5', style });
}

/**
 * Renders 2 PNG image carousel slides optimized for X 2-image posts (4:5 or 1:1).
 */
export async function renderXCarouselSlides(
  post: PostData,
  aspect: CarouselAspect = '4:5',
  style?: Partial<CarouselStyleOptions>
): Promise<CarouselSlide[]> {
  return renderCarouselSlides(post, { platform: 'x', aspect, style });
}

/**
 * Downloads a single carousel slide as a high-resolution PNG file.
 */
export function downloadSingleCarouselSlide(slide: CarouselSlide, postId: string): void {
  const safeId = (postId || 'original-thinking').replace(/[^a-zA-Z0-9_-]/g, '-');
  const padded = String(slide.pageNumber).padStart(2, '0');
  const kindSlug = slide.kind === 'polished' ? 'polished' : 'raw';
  triggerDownload(slide.dataUrl, `${safeId}-x-slide-${padded}-${kindSlug}.png`);
}

/**
 * Bundles the 2 X image carousel slides into a ZIP archive of numbered PNGs and downloads it.
 */
export async function downloadXCarouselZip(
  post: PostData,
  preRenderedSlides?: CarouselSlide[],
  aspect: CarouselAspect = '4:5',
  style?: Partial<CarouselStyleOptions>
): Promise<CarouselSlide[]> {
  const slides =
    preRenderedSlides && preRenderedSlides.length > 0
      ? preRenderedSlides
      : await renderXCarouselSlides(post, aspect, style);

  const safeId = (post.id || 'original-thinking').replace(/[^a-zA-Z0-9_-]/g, '-');
  const entries = slides.map((slide) => {
    const padded = String(slide.pageNumber).padStart(2, '0');
    const kindSlug = slide.kind === 'polished' ? 'polished' : 'raw';
    return {
      name: `${safeId}-x-carousel/${padded}-${kindSlug}.png`,
      data: dataUrlToUint8Array(slide.dataUrl),
    };
  });

  const zipBlob = createZipBlob(entries);
  const blobUrl = URL.createObjectURL(zipBlob);
  triggerDownload(blobUrl, `${safeId}-x-image-carousel.zip`);
  setTimeout(() => URL.revokeObjectURL(blobUrl), 5000);
  return slides;
}

/**
 * Generates an in-feed PDF Carousel for LinkedIn from the rendered slides.
 */
export async function generateLinkedInCarouselPdf(
  post: PostData,
  preRenderedSlides?: CarouselSlide[],
  style?: Partial<CarouselStyleOptions>
): Promise<void> {
  const slides =
    preRenderedSlides && preRenderedSlides.length > 0
      ? preRenderedSlides
      : await renderLinkedInCarouselSlides(post, style);

  const slideW = slides[0]?.width || SLIDE_W;
  const slideH = slides[0]?.height || SLIDE_H;

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'pt',
    format: [slideW, slideH],
    compress: true,
  });

  slides.forEach((slide, index) => {
    if (index > 0) {
      doc.addPage([slide.width || slideW, slide.height || slideH], 'portrait');
    }
    doc.addImage(
      slide.dataUrl,
      'PNG',
      0,
      0,
      slide.width || slideW,
      slide.height || slideH,
      undefined,
      'FAST'
    );
  });

  const safeId = (post.id || 'original-thinking').replace(/[^a-zA-Z0-9_-]/g, '-');
  doc.save(`${safeId}-linkedin-toggle-carousel.pdf`);
}
