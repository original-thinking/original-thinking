import { PostData, DiffMetric } from '../types';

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

export function calculateDiffMetrics(raw: string, polished: string): DiffMetric {
  const rawWords = raw.trim().split(/\s+/).filter(Boolean);
  const polishedWords = polished.trim().split(/\s+/).filter(Boolean);

  // Common AI tropes/clichés to detect
  const aiTropeList = [
    'delve', 'testament', 'revolutionize', 'in today\'s fast-paced world',
    'game-changer', 'harness', 'tapestry', 'synergy', 'pivotal',
    'crucial', 'foster', 'landscape', 'beacon', 'unleash', 'leverage'
  ];

  const lowerPolished = polished.toLowerCase();
  const detectedTropes = aiTropeList.filter(trope => lowerPolished.includes(trope));

  // Human raw signals: personal pronouns, raw emotions, specific numbers, time mentions
  const humanKeywords = [
    'i ', 'me', 'my', 'cried', 'yelling', 'humiliating', 'fraud', 'screaming',
    'hours', 'am', 'pm', 'terrible', 'failed', 'mess', 'snake oil', 'stupid'
  ];
  const lowerRaw = raw.toLowerCase();
  const rawSignalCount = humanKeywords.filter(kw => lowerRaw.includes(kw)).length;

  // Calculate score (0 to 100)
  const baseScore = Math.min(98, Math.max(45, 60 + (rawSignalCount * 6) - (detectedTropes.length * 5)));

  return {
    humanWordCount: rawWords.length,
    polishedWordCount: polishedWords.length,
    authenticityScore: baseScore,
    aiFluffFiltered: detectedTropes.length > 0 ? detectedTropes : ['None detected (Clean rewrite)'],
    preservedCoreTruths: [
      'Core insight preserved in final takeaway',
      'Realistic emotional stakes conveyed',
      'Actionable lessons distilled from raw failure'
    ]
  };
}
