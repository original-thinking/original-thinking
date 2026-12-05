import jsPDF from 'jspdf';
import { PostData } from '../types';
import { createZipBlob, dataUrlToUint8Array, triggerDownload } from './zipGenerator';

export type CarouselPlatform = 'linkedin' | 'x';
export type CarouselAspect = '4:5' | '1:1';

export interface CarouselRenderOptions {
  platform?: CarouselPlatform;
  aspect?: CarouselAspect;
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
  accentHex: string
) {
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

  // Subtle ring border
  ctx.save();
  ctx.strokeStyle = 'rgba(15, 118, 110, 0.25)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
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
  const slideW = SLIDE_W;
  const slideH = aspect === '1:1' ? 1080 : SLIDE_H;
  const forceTwoSlides = platform === 'x';

  if (typeof document !== 'undefined' && document.fonts?.ready) {
    await document.fonts.ready;
  }

  const avatarImg = await loadCorsSafeImage(post.authorAvatar);

  const sansFont = 'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  const serifFont = 'Merriweather, Georgia, serif';
  const monoFont = '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace';

  // Vertical layout metrics derived from slideH (matches 1350px 4:5 and adapts cleanly to 1080px 1:1)
  const footerY = slideH - 130;
  const footerCenterY = footerY + 38;
  const polishedCardH = slideH - 446;
  const rawCardH = slideH - 302;
  const tagsY = footerY - 62;

  // Measure & paginate Polished content
  const { ctx: measureCtx } = createHiResCanvas(slideW, slideH);

  const polishedBlocks = parseContentBlocks(post.polishedContent || '(No polished content yet)');
  const polishedTitle =
    post.title?.trim() && post.title.trim() !== post.id ? post.title.trim() : '';

  const isLongPolished = (post.polishedContent || '').length > 900;
  const initialPolishedFontSize =
    aspect === '1:1' ? (isLongPolished ? 22 : 24) : isLongPolished ? 25 : 28;
  const polishedTextMaxWidth = slideW - 200;
  const polishedTitleHeight = polishedTitle ? 72 : 0;
  const polishedBodyAreaHeight = Math.max(220, polishedCardH - 144 - polishedTitleHeight);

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
  const rawBodyAreaHeight = Math.max(260, rawCardH - 238);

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

    // Warm editorial paper canvas
    ctx.fillStyle = '#FCFBF8';
    ctx.fillRect(0, 0, slideW, slideH);

    // Subtle dot grid texture
    ctx.fillStyle = 'rgba(120, 113, 108, 0.14)';
    for (let gx = 28; gx < slideW; gx += 28) {
      for (let gy = 28; gy < slideH; gy += 28) {
        ctx.fillRect(gx, gy, 1.5, 1.5);
      }
    }

    // Top gradient bar (Teal -> Amber)
    const grad = ctx.createLinearGradient(0, 0, slideW, 0);
    grad.addColorStop(0, '#0F766E');
    grad.addColorStop(1, '#D97706');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, slideW, 14);

    // Top Segmented Switch Bar
    ctx.fillStyle = '#F4F1EA';
    drawRoundedRect(ctx, 60, 44, slideW - 120, 74, 18);
    ctx.fill();
    ctx.strokeStyle = '#E7E2D8';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Active Pill: AI Polished Post
    ctx.fillStyle = '#0F766E';
    drawRoundedRect(ctx, 70, 54, 365, 54, 12);
    ctx.fill();

    ctx.fillStyle = '#FFFFFF';
    ctx.font = `700 21px ${sansFont}`;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';
    ctx.fillText('1. AI Polished Post', 70 + 365 / 2, 81);

    // Inactive Pill: Original Human Thinking
    ctx.fillStyle = '#57534E';
    ctx.font = `600 20px ${sansFont}`;
    ctx.fillText('2. Original Human Thinking  →', 661, 81);
    ctx.textAlign = 'left';

    // Slide Counter Badge on right
    ctx.fillStyle = '#E7E2D8';
    drawRoundedRect(ctx, 886, 61, 118, 40, 20);
    ctx.fill();
    ctx.fillStyle = '#44403C';
    ctx.font = `700 18px ${monoFont}`;
    ctx.textAlign = 'center';
    ctx.fillText(`${pageNum} / ${totalSlides}`, 945, 81);
    ctx.textAlign = 'left';

    // Author Header Card
    ctx.fillStyle = '#FFFFFF';
    drawRoundedRect(ctx, 60, 142, slideW - 120, 120, 20);
    ctx.fill();
    ctx.strokeStyle = '#E7E2D8';
    ctx.lineWidth = 2;
    ctx.stroke();

    drawAvatar(ctx, avatarImg, post.authorName, 126, 202, 38, '#0F766E');

    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#1C1917';
    ctx.font = `700 28px ${sansFont}`;
    ctx.fillText(post.authorName || 'Author', 184, 194);

    if (post.authorHandle) {
      const nameWidth = ctx.measureText(post.authorName || 'Author').width;
      ctx.fillStyle = '#78716C';
      ctx.font = `500 20px ${monoFont}`;
      ctx.fillText(post.authorHandle, Math.min(198 + nameWidth, 720), 194);
    }

    if (post.authorTitle) {
      ctx.fillStyle = '#57534E';
      ctx.font = `400 20px ${sansFont}`;
      let headline = post.authorTitle;
      while (headline.length > 10 && ctx.measureText(headline).width > 740) {
        headline = headline.slice(0, -4) + '...';
      }
      ctx.fillText(headline, 184, 230);
    }

    // Main Content Card
    ctx.save();
    ctx.shadowColor = 'rgba(28, 25, 23, 0.06)';
    ctx.shadowBlur = 24;
    ctx.shadowOffsetY = 8;
    ctx.fillStyle = '#FFFFFF';
    drawRoundedRect(ctx, 60, 286, slideW - 120, polishedCardH, 24);
    ctx.fill();
    ctx.restore();

    ctx.strokeStyle = '#E7E2D8';
    ctx.lineWidth = 2;
    drawRoundedRect(ctx, 60, 286, slideW - 120, polishedCardH, 24);
    ctx.stroke();

    // Left accent stripe inside card
    ctx.fillStyle = '#0F766E';
    drawRoundedRect(ctx, 60, 286, 10, polishedCardH, 4);
    ctx.fill();

    let bodyStartY = 334;

    // Optional Post Title on first page
    if (idx === 0 && polishedTitle) {
      ctx.fillStyle = '#1C1917';
      ctx.font = `700 32px ${serifFont}`;
      ctx.textBaseline = 'top';
      let titleText = polishedTitle;
      while (titleText.length > 8 && ctx.measureText(titleText).width > polishedTextMaxWidth) {
        titleText = titleText.slice(0, -4) + '...';
      }
      ctx.fillText(titleText, 104, bodyStartY);
      bodyStartY += 54;

      ctx.strokeStyle = '#E7E2D8';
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
        textColor: '#292524',
        headingColor: '#0F766E',
        accentColor: '#0F766E',
        quoteBarColor: '#0F766E',
        codeBg: '#F4F1EA',
        codeColor: '#9A3412',
        dividerColor: '#E7E2D8',
      }
    );

    // Tags strip at bottom of content card (on last polished page)
    if (idx === polishedPages.length - 1 && post.tags && post.tags.length > 0) {
      ctx.font = `600 19px ${sansFont}`;
      ctx.fillStyle = '#0F766E';
      ctx.textBaseline = 'bottom';
      const tagsStr = post.tags.slice(0, 5).join('   ');
      ctx.fillText(tagsStr, 104, tagsY);
    }

    // Bottom Call-to-Flip Footer
    ctx.fillStyle = '#0F766E';
    drawRoundedRect(ctx, 60, footerY, slideW - 120, 76, 18);
    ctx.fill();

    ctx.fillStyle = '#FFFFFF';
    ctx.font = `700 24px ${sansFont}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const footerText =
      idx < polishedPages.length - 1
        ? 'Swipe to continue polished post  →'
        : platform === 'x'
        ? 'Swipe next image to read the unfiltered human draft  →'
        : 'Swipe to next slide to read the unfiltered human draft  →';
    ctx.fillText(footerText, slideW / 2, footerCenterY);
    ctx.textAlign = 'left';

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

    // Warm editorial paper canvas (matching Polished slide & Studio wrapper)
    ctx.fillStyle = '#FCFBF8';
    ctx.fillRect(0, 0, slideW, slideH);

    // Subtle dot grid texture
    ctx.fillStyle = 'rgba(120, 113, 108, 0.14)';
    for (let gx = 28; gx < slideW; gx += 28) {
      for (let gy = 28; gy < slideH; gy += 28) {
        ctx.fillRect(gx, gy, 1.5, 1.5);
      }
    }

    // Top gradient bar (Amber -> Teal)
    const grad = ctx.createLinearGradient(0, 0, slideW, 0);
    grad.addColorStop(0, '#D97706');
    grad.addColorStop(1, '#0F766E');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, slideW, 14);

    // Top Segmented Switch Bar
    ctx.fillStyle = '#F4F1EA';
    drawRoundedRect(ctx, 60, 44, slideW - 120, 74, 18);
    ctx.fill();
    ctx.strokeStyle = '#E7E2D8';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Inactive Pill: AI Polished Post
    ctx.fillStyle = '#57534E';
    ctx.font = `600 20px ${sansFont}`;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';
    ctx.fillText('←  1. AI Polished Post', 248, 81);

    // Active Pill: Original Human Thinking
    ctx.fillStyle = '#B45309';
    drawRoundedRect(ctx, 434, 54, 440, 54, 12);
    ctx.fill();

    ctx.fillStyle = '#FFFFFF';
    ctx.font = `700 21px ${sansFont}`;
    ctx.fillText('2. Original Human Thinking', 434 + 440 / 2, 81);
    ctx.textAlign = 'left';

    // Slide Counter Badge
    ctx.fillStyle = '#FEF3C7';
    drawRoundedRect(ctx, 886, 61, 118, 40, 20);
    ctx.fill();
    ctx.fillStyle = '#92400E';
    ctx.font = `700 18px ${monoFont}`;
    ctx.textAlign = 'center';
    ctx.fillText(`${pageNum} / ${totalSlides}`, 945, 81);
    ctx.textAlign = 'left';

    // Studio Right Pane Card (#FBF7EC with border-amber-200)
    ctx.save();
    ctx.shadowColor = 'rgba(28, 25, 23, 0.06)';
    ctx.shadowBlur = 24;
    ctx.shadowOffsetY = 8;
    ctx.fillStyle = '#FBF7EC';
    drawRoundedRect(ctx, 60, 142, slideW - 120, rawCardH, 24);
    ctx.fill();
    ctx.restore();

    ctx.strokeStyle = '#FDE68A';
    ctx.lineWidth = 2;
    drawRoundedRect(ctx, 60, 142, slideW - 120, rawCardH, 24);
    ctx.stroke();

    // Left warm amber accent stripe inside card
    ctx.fillStyle = '#D97706';
    drawRoundedRect(ctx, 60, 142, 10, rawCardH, 4);
    ctx.fill();

    // Studio Pane Card Header
    ctx.fillStyle = '#FEF3C7';
    drawRoundedRect(ctx, 100, 170, 48, 48, 12);
    ctx.fill();
    ctx.strokeStyle = '#FCD34D';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.font = `24px ${sansFont}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('🧠', 124, 195);
    ctx.textAlign = 'left';

    ctx.textBaseline = 'top';
    ctx.fillStyle = '#451A03';
    ctx.font = `700 21px ${sansFont}`;
    ctx.fillText('ORIGINAL HUMAN THINKING', 164, 173);

    ctx.fillStyle = 'rgba(120, 53, 15, 0.78)';
    ctx.font = `400 17px ${sansFont}`;
    ctx.fillText('Raw notes, mind maps, drafts & resources', 164, 201);

    // Unedited draft pill on top right
    ctx.fillStyle = '#FEF3C7';
    drawRoundedRect(ctx, slideW - 238, 176, 142, 34, 10);
    ctx.fill();
    ctx.strokeStyle = '#FCD34D';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#92400E';
    ctx.font = `600 15px ${sansFont}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Unedited draft', slideW - 167, 193);
    ctx.textAlign = 'left';

    // Header divider
    ctx.strokeStyle = 'rgba(253, 230, 138, 0.9)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(100, 236);
    ctx.lineTo(slideW - 96, 236);
    ctx.stroke();

    // Context Origin Inputs Strip (matching Studio Pane)
    ctx.fillStyle = 'rgba(254, 243, 199, 0.55)';
    drawRoundedRect(ctx, 100, 254, slideW - 196, 54, 14);
    ctx.fill();
    ctx.strokeStyle = 'rgba(253, 230, 138, 0.95)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Minimal clock icon
    ctx.save();
    ctx.strokeStyle = '#B45309';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(124, 281, 9, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(124, 276);
    ctx.lineTo(124, 281);
    ctx.lineTo(128, 284);
    ctx.stroke();
    ctx.restore();

    const originDateText = post.rawNoteDate?.trim() || 'Captured raw draft';
    ctx.fillStyle = '#78350F';
    ctx.font = `600 17px ${monoFont}`;
    ctx.textBaseline = 'middle';
    ctx.fillText(originDateText, 144, 281);

    const dateWidth = ctx.measureText(originDateText).width;
    const rawContext = post.rawNoteContext?.trim();
    if (rawContext) {
      const contextStartX = 144 + dateWidth + 24;
      const maxContextW = slideW - 116 - contextStartX;
      if (maxContextW > 120) {
        ctx.fillStyle = '#D97706';
        ctx.font = `600 17px ${sansFont}`;
        ctx.fillText('•', contextStartX, 281);

        ctx.fillStyle = '#92400E';
        ctx.font = `italic 17px ${sansFont}`;
        let contextDisplay = rawContext;
        while (
          contextDisplay.length > 8 &&
          ctx.measureText(contextDisplay).width > maxContextW - 22
        ) {
          contextDisplay = contextDisplay.slice(0, -4) + '...';
        }
        ctx.fillText(contextDisplay, contextStartX + 18, 281);
      }
    }

    // Raw Content Body
    drawLinesOnCanvas(
      ctx,
      pageLines,
      100,
      336,
      rawTextMaxWidth,
      rawFontSize,
      monoFont,
      monoFont,
      {
        textColor: '#1C1917',
        headingColor: '#92400E',
        accentColor: '#B45309',
        quoteBarColor: '#D97706',
        codeBg: '#FEF3C7',
        codeColor: '#78350F',
        dividerColor: '#FDE68A',
      }
    );

    // Bottom Editorial Footer
    ctx.fillStyle = '#F4F1EA';
    drawRoundedRect(ctx, 60, footerY, slideW - 120, 76, 18);
    ctx.fill();
    ctx.strokeStyle = '#E7E2D8';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#57534E';
    ctx.font = `600 20px ${sansFont}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const rawFooter =
      idx < rawPages.length - 1
        ? 'Swipe to continue raw notes  →'
        : `Original Thinking  •  ${post.authorName || 'Author'}${post.authorHandle ? `  (${post.authorHandle})` : ''}`;
    ctx.fillText(rawFooter, slideW / 2, footerCenterY);
    ctx.textAlign = 'left';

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
export async function renderLinkedInCarouselSlides(post: PostData): Promise<CarouselSlide[]> {
  return renderCarouselSlides(post, { platform: 'linkedin', aspect: '4:5' });
}

/**
 * Renders 2 PNG image carousel slides optimized for X 2-image posts (4:5 or 1:1).
 */
export async function renderXCarouselSlides(
  post: PostData,
  aspect: CarouselAspect = '4:5'
): Promise<CarouselSlide[]> {
  return renderCarouselSlides(post, { platform: 'x', aspect });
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
  aspect: CarouselAspect = '4:5'
): Promise<CarouselSlide[]> {
  const slides =
    preRenderedSlides && preRenderedSlides.length > 0
      ? preRenderedSlides
      : await renderXCarouselSlides(post, aspect);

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
  preRenderedSlides?: CarouselSlide[]
): Promise<void> {
  const slides =
    preRenderedSlides && preRenderedSlides.length > 0
      ? preRenderedSlides
      : await renderLinkedInCarouselSlides(post);

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'pt',
    format: [SLIDE_W, SLIDE_H],
    compress: true,
  });

  slides.forEach((slide, index) => {
    if (index > 0) {
      doc.addPage([SLIDE_W, SLIDE_H], 'portrait');
    }
    doc.addImage(slide.dataUrl, 'PNG', 0, 0, SLIDE_W, SLIDE_H, undefined, 'FAST');
  });

  const safeId = (post.id || 'original-thinking').replace(/[^a-zA-Z0-9_-]/g, '-');
  doc.save(`${safeId}-linkedin-toggle-carousel.pdf`);
}
