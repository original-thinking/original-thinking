import { PostData } from '../types';

export function generateLinkedInText(post: PostData, includeRawInFold: boolean = true): string {
  if (!includeRawInFold) {
    return `${post.polishedContent}\n\n${post.tags.join(' ')}`;
  }

  return `${post.polishedContent}

.
.
.
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
🧠 ORIGINAL HUMAN THINKING (UNFILTERED)
📅 ${post.rawNoteDate}
📌 ${post.rawNoteContext}
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

${post.rawContent}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
${post.tags.join(' ')}`;
}

export function generateXThread(post: PostData): { tweet1: string; reply: string } {
  // First tweet: Hook + Core Takeaway + Teaser to Reply
  const hook = post.polishedContent.split('\n\n')[0] || post.polishedContent.slice(0, 180);
  const tweet1 = `${hook}

🧵 Read the full takeaway below, then toggle down to see the raw, unfiltered 5 AM thought that sparked this: 👇`;

  // Tweet 2 (Reply): Raw Thinking + Context
  const reply = `🧠 ORIGINAL HUMAN BRAIN DUMP (${post.rawNoteDate}):

"${post.rawContent.slice(0, 240)}..."

Context: ${post.rawNoteContext}`;

  return {
    tweet1: tweet1.length > 280 ? tweet1.slice(0, 276) + '...' : tweet1,
    reply: reply.length > 280 ? reply.slice(0, 276) + '...' : reply,
  };
}

export function generateEmbedHtml(post: PostData, originUrl: string = 'https://originalthinking.app'): string {
  return `<!-- Original Thinking Embed: Interactive Dual-Layer Post -->
<div style="max-width: 600px; margin: 0 auto; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 24px rgba(0,0,0,0.12);">
  <iframe 
    src="${originUrl}/embed/${post.id}" 
    width="100%" 
    height="520" 
    frameborder="0" 
    scrolling="no" 
    style="border: none; display: block; border-radius: 12px;"
    title="Original Thinking: ${post.title}"
  ></iframe>
</div>`;
}

export function detectAiTropes(polished: string): string[] {
  const aiTropeList = [
    'delve', 'testament', 'revolutionize', 'in today\'s fast-paced world',
    'game-changer', 'harness', 'tapestry', 'synergy', 'pivotal',
    'crucial', 'foster', 'landscape', 'beacon', 'unleash', 'leverage'
  ];

  const lowerPolished = polished.toLowerCase();
  return aiTropeList.filter((trope) => lowerPolished.includes(trope));
}

/**
 * Detects Markdown / rich-text formatting tokens that standard LinkedIn and X
 * plain-text feed composers will display literally rather than render.
 */
export function detectMarkdownSyntax(text: string): string[] {
  if (!text) return [];
  const found: string[] = [];

  if (/^#{1,6}\s+\S/m.test(text)) found.push('Headings (#)');
  if (/\*\*[^*\n]+\*\*|__[^_\n]+__/.test(text)) found.push('Bold (**text**)');
  if (/(?<!\*)\*[^*\s][^*\n]*?\*(?!\*)|(?<!_)_[^_\s][^_\n]*?_(?!_)/.test(text)) {
    found.push('Italic (*text*)');
  }
  if (/~~[^~\n]+~~/.test(text)) found.push('Strikethrough (~~text~~)');
  if (/```[\s\S]*?```|`[^`\n]+`/.test(text)) found.push('Code (`code`)');
  if (/\[[^\]\n]+\]\([^)\s]+\)/.test(text)) found.push('Markdown links ([text](url))');
  if (/^>\s+\S/m.test(text)) found.push('Blockquotes (>)');
  if (/^(?:[-*]|\d+\.)\s+\[[ xX]\]/m.test(text)) found.push('Checklists (- [ ])');
  if (/^(?:---|\*\*\*|___)\s*$/m.test(text)) found.push('Dividers (---)');

  return found;
}
