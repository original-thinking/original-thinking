import jsPDF from 'jspdf';
import { PostData } from '../types';

/**
 * Generates an in-feed PDF Carousel for LinkedIn.
 * When uploaded as a LinkedIn Document, users can click/swipe between
 * Slide 1 (AI Polished Post) and Slide 2 (Original Human Thinking).
 */
export async function generateLinkedInCarouselPdf(post: PostData): Promise<void> {
  // 1080x1350 is the optimal 4:5 portrait ratio for mobile/desktop LinkedIn carousels
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'px',
    format: [1080, 1350]
  });

  const width = 1080;
  const height = 1350;

  // ----------------------------------------------------------------------
  // SLIDE 1: POLISHED VERSION
  // ----------------------------------------------------------------------
  // Background
  doc.setFillColor(15, 23, 42); // slate-900
  doc.rect(0, 0, width, height, 'F');

  // Accent Gradient bar top
  doc.setFillColor(59, 130, 246); // blue-500
  doc.rect(0, 0, width, 16, 'F');

  // Top Navigation / Carousel Indicator
  doc.setFillColor(30, 41, 59); // slate-800
  doc.roundedRect(60, 50, width - 120, 80, 20, 20, 'F');

  // Active Pill: Polished
  doc.setFillColor(37, 99, 235); // blue-600
  doc.roundedRect(75, 62, 380, 56, 14, 14, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(26);
  doc.text('✨ 1. AI Polished Post', 110, 99);

  // Inactive Pill: Raw Thinking
  doc.setTextColor(148, 163, 184); // slate-400
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(24);
  doc.text('🧠 2. Raw Human Origin ▶', 520, 99);

  // Author Header
  doc.setFillColor(30, 41, 59); // slate-800
  doc.roundedRect(60, 160, width - 120, 120, 16, 16, 'F');

  // Avatar placeholder circle
  doc.setFillColor(59, 130, 246);
  doc.circle(130, 220, 40, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(36);
  const initials = post.authorName.split(' ').map(n => n[0]).join('').slice(0, 2);
  doc.text(initials, 114, 232);

  // Author details
  doc.setFontSize(32);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(248, 250, 252);
  doc.text(post.authorName, 195, 205);

  doc.setFontSize(20);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(148, 163, 184);
  const titleLine = doc.splitTextToSize(post.authorTitle, 750);
  doc.text(titleLine[0] || '', 195, 235);
  if (titleLine[1]) {
    doc.text(titleLine[1], 195, 258);
  }

  // Polished Content Card
  doc.setFillColor(30, 41, 59, 0.6);
  doc.roundedRect(60, 310, width - 120, 870, 20, 20, 'F');

  // Content text
  doc.setTextColor(241, 245, 249);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(28);
  const polishedLines = doc.splitTextToSize(post.polishedContent, width - 200);
  
  // Render with line spacing
  let currentY = 370;
  for (let i = 0; i < Math.min(polishedLines.length, 25); i++) {
    doc.text(polishedLines[i], 100, currentY);
    currentY += 34;
  }

  // Footer Banner: Call to Flip
  doc.setFillColor(37, 99, 235); // blue-600
  doc.roundedRect(60, 1210, width - 120, 80, 18, 18, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(26);
  doc.text('Swipe or click next slide to read the unfiltered human draft ➔', width / 2, 1258, { align: 'center' });


  // ----------------------------------------------------------------------
  // SLIDE 2: RAW HUMAN THINKING
  // ----------------------------------------------------------------------
  doc.addPage([1080, 1350], 'portrait');

  // Background - Authentic Cream Paper
  doc.setFillColor(254, 252, 232); // paper yellow / warm amber
  doc.rect(0, 0, width, height, 'F');

  // Notebook red margin line
  doc.setDrawColor(248, 113, 113); // red-400
  doc.setLineWidth(3);
  doc.line(160, 0, 160, height);

  // Ruled horizontal lines
  doc.setDrawColor(226, 232, 240); // slate-200
  doc.setLineWidth(1);
  for (let y = 180; y < height - 100; y += 40) {
    doc.line(0, y, width, y);
  }

  // Top Toggle Bar
  doc.setFillColor(253, 230, 138); // amber-200
  doc.roundedRect(60, 40, width - 120, 75, 18, 18, 'F');

  doc.setTextColor(100, 116, 139);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(22);
  doc.text('◀ 1. AI Polished', 100, 85);

  // Active Pill: Raw Human
  doc.setFillColor(217, 119, 6); // amber-600
  doc.roundedRect(480, 50, 520, 55, 14, 14, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(24);
  doc.text('🧠 2. The Original Human Thinking', 510, 85);

  // Digital Sticky Note Badge
  doc.setFillColor(254, 240, 138); // yellow-200
  doc.roundedRect(180, 140, 720, 95, 12, 12, 'F');
  doc.setDrawColor(234, 179, 8); // yellow-500
  doc.setLineWidth(2);
  doc.roundedRect(180, 140, 720, 95, 12, 12, 'D');

  doc.setTextColor(113, 63, 18); // yellow-900
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(20);
  doc.text('📌 CONTEXT & ORIGIN (UNFILTERED)', 210, 172);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(18);
  doc.setTextColor(146, 64, 14);
  const contextLines = doc.splitTextToSize(`${post.rawNoteDate} • ${post.rawNoteContext}`, 660);
  doc.text(contextLines[0] || '', 210, 198);
  if (contextLines[1]) doc.text(contextLines[1], 210, 218);

  // Raw Content
  doc.setTextColor(30, 41, 59); // slate-800
  doc.setFont('courier', 'bold'); // Monospace/typewriter aesthetic
  doc.setFontSize(25);
  const rawLines = doc.splitTextToSize(post.rawContent, width - 260);

  currentY = 280;
  for (let i = 0; i < Math.min(rawLines.length, 26); i++) {
    doc.text(rawLines[i], 190, currentY);
    currentY += 36;
  }

  // Footer Tag
  doc.setFillColor(241, 245, 249);
  doc.roundedRect(60, 1220, width - 120, 70, 14, 14, 'F');
  doc.setTextColor(71, 85, 105);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(20);
  doc.text('Original Thinking Engine • Proof of Authenticity in the Age of AI', width / 2, 1262, { align: 'center' });

  // Save the document
  doc.save(`${post.id}-linkedin-toggle-carousel.pdf`);
}
