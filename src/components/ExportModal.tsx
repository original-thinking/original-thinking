import React, { useState } from 'react';
import {
  X, Copy, Check, Download, FileText, Share2, Layers,
  ExternalLink, Sparkles, CheckCircle2, Globe, Link2
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { PostData, ArtifactRecord } from '../types';
import {
  generateLinkedInText,
  generateXThread,
  generateEmbedHtml
} from '../utils/formatters';
import { generateLinkedInCarouselPdf } from '../utils/pdfGenerator';

interface ExportModalProps {
  post: PostData;
  isOpen: boolean;
  onClose: () => void;
  onRecordArtifact?: (artifact: ArtifactRecord) => void;
  onOpenPublishLink?: () => void;
}

export const ExportModal: React.FC<ExportModalProps> = ({
  post,
  isOpen,
  onClose,
  onRecordArtifact,
  onOpenPublishLink,
}) => {
  const [activeTab, setActiveTab] = useState<'linkedin' | 'x' | 'pdf' | 'embed'>('linkedin');
  const [includeFold, setIncludeFold] = useState(true);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);

  if (!isOpen) return null;

  const triggerConfetti = () => {
    confetti({
      particleCount: 50,
      spread: 60,
      origin: { y: 0.8 }
    });
  };

  const copyToClipboard = (
    text: string,
    key: string,
    artifactType: ArtifactRecord['type'],
    artifactLabel: string
  ) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    onRecordArtifact?.({
      type: artifactType,
      label: artifactLabel,
      generatedAt: new Date().toISOString(),
    });
    triggerConfetti();
    setTimeout(() => setCopiedKey(null), 2500);
  };

  const handleDownloadPdf = async () => {
    try {
      setIsGeneratingPdf(true);
      await generateLinkedInCarouselPdf(post);
      onRecordArtifact?.({
        type: 'linkedin-pdf',
        label: 'LinkedIn PDF Carousel (1080x1350)',
        generatedAt: new Date().toISOString(),
      });
      triggerConfetti();
    } catch (err) {
      console.error('Failed to generate PDF', err);
    } finally {
      setIsGeneratingPdf(false);
    }
  };

  const linkedInText = generateLinkedInText(post, includeFold);
  const xThread = generateXThread(post);
  const embedCode = generateEmbedHtml(post);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-6 bg-slate-950/80 backdrop-blur-sm animate-fadeIn">
      <div className="w-full max-w-2xl bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        
        {/* Modal Header */}
        <div className="px-4 sm:px-6 py-3.5 sm:py-4 border-b border-slate-800 flex items-center justify-between gap-2 bg-slate-950/60">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="p-2 rounded-xl bg-gradient-to-tr from-indigo-500 to-amber-500 text-white shrink-0">
              <Share2 className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="font-bold text-sm sm:text-base text-white truncate">Copy & Export Hub</h3>
              <p className="text-[11px] sm:text-xs text-slate-400 truncate">Choose how you want to deploy this post</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Export Tabs */}
        <div className="px-4 sm:px-6 pt-3 sm:pt-4 border-b border-slate-800 flex items-center gap-2 overflow-x-auto">
          <button
            onClick={() => setActiveTab('linkedin')}
            className={`pb-3 px-3 text-xs font-semibold border-b-2 transition flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === 'linkedin'
                ? 'border-blue-500 text-blue-400'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <span className="font-bold">in</span>
            <span>LinkedIn Text</span>
          </button>

          <button
            onClick={() => setActiveTab('pdf')}
            className={`pb-3 px-3 text-xs font-semibold border-b-2 transition flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === 'pdf'
                ? 'border-amber-500 text-amber-400'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Download className="w-3.5 h-3.5" />
            <span>LinkedIn PDF Carousel (In-Feed Flip)</span>
          </button>

          <button
            onClick={() => setActiveTab('x')}
            className={`pb-3 px-3 text-xs font-semibold border-b-2 transition flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === 'x'
                ? 'border-sky-500 text-sky-400'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <span className="font-bold text-sm">𝕏</span>
            <span>X (Twitter) Thread</span>
          </button>

          <button
            onClick={() => setActiveTab('embed')}
            className={`pb-3 px-3 text-xs font-semibold border-b-2 transition flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === 'embed'
                ? 'border-indigo-500 text-indigo-400'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Interactive Embed</span>
          </button>
        </div>

        {/* Modal Content */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-4">
          
          {/* TAB 1: LINKEDIN TEXT */}
          {activeTab === 'linkedin' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between bg-slate-950 p-3 rounded-xl border border-slate-800">
                <div>
                  <p className="text-xs font-semibold text-white">Include Raw Thought Under "See More" Fold</p>
                  <p className="text-[11px] text-slate-400">Readers read polished post, then click "...see more" to uncover raw notes</p>
                </div>
                <input
                  type="checkbox"
                  checked={includeFold}
                  onChange={(e) => setIncludeFold(e.target.checked)}
                  className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500 bg-slate-800 border-slate-700 cursor-pointer"
                />
              </div>

              <div className="relative">
                <textarea
                  readOnly
                  value={linkedInText}
                  rows={9}
                  className="w-full text-xs font-mono bg-slate-950 border border-slate-800 rounded-xl p-3.5 text-slate-300 focus:outline-none"
                />
                <button
                  onClick={() => copyToClipboard(linkedInText, 'linkedin-text', 'linkedin-text', includeFold ? 'LinkedIn Text (With Fold)' : 'LinkedIn Text')}
                  className="absolute top-3 right-3 flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold shadow-md transition"
                >
                  {copiedKey === 'linkedin-text' ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      <span>Copied!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy Text</span>
                    </>
                  )}
                </button>
              </div>

              <p className="text-xs text-slate-400 flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                Ready to paste into LinkedIn's "Start a post" modal.
              </p>
            </div>
          )}

          {/* TAB 2: LINKEDIN PDF CAROUSEL (IN-FEED TOGGLE) */}
          {activeTab === 'pdf' && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-200 text-xs leading-relaxed space-y-2">
                <p className="font-semibold text-amber-300 flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4" />
                  How the In-Feed Carousel Works:
                </p>
                <ol className="list-decimal pl-4 space-y-1 text-amber-200/90">
                  <li>Download this customized 2-slide PDF document.</li>
                  <li>In LinkedIn, click <strong>"Start a post"</strong> ➔ click the <strong>Document icon 📄</strong>.</li>
                  <li>Upload the PDF. <strong>Slide 1</strong> shows the polished takeaway; <strong>Slide 2</strong> is the raw human origin card.</li>
                  <li>LinkedIn readers can click the arrow right inside the feed to flip between both layers!</li>
                </ol>
              </div>

              <div className="flex flex-col items-center justify-center p-6 border-2 border-dashed border-slate-700 rounded-xl bg-slate-950/60 text-center gap-3">
                <FileText className="w-12 h-12 text-amber-400" />
                <div>
                  <h4 className="text-sm font-bold text-white">LinkedIn Toggle Carousel Document</h4>
                  <p className="text-xs text-slate-400">Optimized 4:5 portrait ratio (1080x1350) for mobile & desktop feeds</p>
                </div>
                <button
                  onClick={handleDownloadPdf}
                  disabled={isGeneratingPdf}
                  className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-bold text-xs sm:text-sm shadow-lg shadow-amber-500/20 transition hover:scale-105"
                >
                  <Download className="w-4 h-4" />
                  <span>{isGeneratingPdf ? 'Generating PDF...' : 'Download Carousel PDF'}</span>
                </button>
              </div>
            </div>
          )}

          {/* TAB 3: X (TWITTER) THREAD */}
          {activeTab === 'x' && (
            <div className="space-y-4">
              {/* Tweet 1 */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-sky-400">Tweet 1: Polished Hook</span>
                  <span className="text-slate-500">{xThread.tweet1.length}/280</span>
                </div>
                <div className="relative">
                  <textarea
                    readOnly
                    value={xThread.tweet1}
                    rows={3}
                    className="w-full text-xs font-mono bg-slate-950 border border-slate-800 rounded-xl p-3 text-slate-300 focus:outline-none"
                  />
                  <button
                    onClick={() => copyToClipboard(xThread.tweet1, 'tweet-1', 'x-thread', 'X (Twitter) Thread')}
                    className="absolute top-2.5 right-2.5 p-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs transition"
                    title="Copy Tweet 1"
                  >
                    {copiedKey === 'tweet-1' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>

              {/* Reply Tweet */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-amber-400">Tweet 2: Raw Brainstorm Reply</span>
                  <span className="text-slate-500">{xThread.reply.length}/280</span>
                </div>
                <div className="relative">
                  <textarea
                    readOnly
                    value={xThread.reply}
                    rows={3}
                    className="w-full text-xs font-mono bg-slate-950 border border-slate-800 rounded-xl p-3 text-slate-300 focus:outline-none"
                  />
                  <button
                    onClick={() => copyToClipboard(xThread.reply, 'tweet-reply', 'x-thread', 'X (Twitter) Thread')}
                    className="absolute top-2.5 right-2.5 p-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-xs transition"
                    title="Copy Tweet Reply"
                  >
                    {copiedKey === 'tweet-reply' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: INTERACTIVE EMBED & PUBLIC SHARE LINK */}
          {activeTab === 'embed' && (
            <div className="space-y-4">
              {/* Public GitHub Share Link Box */}
              <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-emerald-300 flex items-center gap-1.5">
                    <Globe className="w-4 h-4" />
                    Public Shareable Reader Link (Zero-Login)
                  </span>
                </div>
                {post.publicShareUrl ? (
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      readOnly
                      value={post.publicShareUrl}
                      className="flex-1 text-xs font-mono bg-slate-950 border border-slate-800 rounded-lg px-3 py-1.5 text-slate-200 focus:outline-none min-w-0"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(post.publicShareUrl!);
                        setCopiedKey('public-share-url');
                        triggerConfetti();
                        setTimeout(() => setCopiedKey(null), 2500);
                      }}
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold inline-flex items-center gap-1 shrink-0"
                    >
                      {copiedKey === 'public-share-url' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedKey === 'public-share-url' ? 'Copied!' : 'Copy'}</span>
                    </button>
                  </div>
                ) : (
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                    <p className="text-xs text-slate-300">
                      Publish this post to your Public GitHub Repo to generate a shareable link readers can open without logging in.
                    </p>
                    {onOpenPublishLink && (
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onOpenPublishLink();
                        }}
                        className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 self-start sm:self-auto"
                      >
                        <Link2 className="w-3.5 h-3.5" />
                        <span>Create Public Link</span>
                      </button>
                    )}
                  </div>
                )}
              </div>

              <p className="text-xs text-slate-400">
                Or embed this responsive dual-layer card on your blog (Substack, Medium, Ghost, Webflow) so readers can toggle between polished and raw:
              </p>
              <div className="relative">
                <textarea
                  readOnly
                  value={embedCode}
                  rows={6}
                  className="w-full text-xs font-mono bg-slate-950 border border-slate-800 rounded-xl p-3.5 text-slate-300 focus:outline-none"
                />
                <button
                  onClick={() => copyToClipboard(embedCode, 'embed-code', 'embed-html', 'Interactive HTML Embed')}
                  className="absolute top-3 right-3 flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shadow-md transition"
                >
                  {copiedKey === 'embed-code' ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      <span>Copied!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy Embed Code</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          )}

        </div>

        {/* Modal Footer */}
        <div className="px-6 py-3 border-t border-slate-800 bg-slate-950/60 flex items-center justify-end">
          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg text-xs font-medium text-slate-300 hover:text-white hover:bg-slate-800 transition"
          >
            Close
          </button>
        </div>

      </div>
    </div>
  );
};
