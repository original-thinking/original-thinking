import React, { useState } from 'react';
import {
  X, Send, CheckCircle2, AlertCircle, ExternalLink, RefreshCw,
  ShieldCheck, FileText, MessageSquare, Layers, Globe, Link2, Copy, Check, AlertTriangle
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { PostData, AuthStatus, SocialPublishRecord, ArtifactRecord } from '../types';
import { generateLinkedInText, generateXThread, detectMarkdownSyntax } from '../utils/formatters';
import {
  GitHubUser, getStoredDraftsRepo, getStoredPublicRepo,
  parseOwnerAndRepo, publishDraftToPublicRepo
} from '../services/githubStorage';

interface PublishModalProps {
  post: PostData;
  isOpen: boolean;
  onClose: () => void;
  authStatus: AuthStatus;
  onConnect: (platform: 'linkedin' | 'x') => Promise<void>;
  onDisconnect: (platform: 'linkedin' | 'x') => Promise<void>;
  onRecordSocialPublish?: (record: SocialPublishRecord) => void;
  onRecordArtifact?: (artifact: ArtifactRecord) => void;
  githubUser?: GitHubUser | null;
  onUpdatePost?: (updated: Partial<PostData>) => void;
}

export const PublishModal: React.FC<PublishModalProps> = ({
  post,
  isOpen,
  onClose,
  authStatus,
  onConnect,
  onDisconnect,
  onRecordSocialPublish,
  onRecordArtifact,
  githubUser,
  onUpdatePost,
}) => {
  const [targetLinkedIn, setTargetLinkedIn] = useState(true);
  const [targetX, setTargetX] = useState(true);
  const [linkedinFormat, setLinkedinFormat] = useState<'carousel' | 'text'>('carousel');
  const [xFormat, setXFormat] = useState<'thread' | 'single'>('thread');
  const [alsoPublishPublicLink, setAlsoPublishPublicLink] = useState(true);
  const [copiedShareUrl, setCopiedShareUrl] = useState(false);

  const [isPublishing, setIsPublishing] = useState(false);
  const [publishProgress, setPublishProgress] = useState<string>('');
  const [publishError, setPublishError] = useState<string>('');
  const [results, setResults] = useState<{
    linkedin?: { postUrl: string; message: string };
    x?: { postUrl: string; message: string };
    shareUrl?: string;
    movedFromPrivate?: boolean;
  } | null>(null);

  if (!isOpen) return null;

  const publicRepoFullName = getStoredPublicRepo();
  const draftsRepoFullName = getStoredDraftsRepo();
  const canPublishPublicLink = Boolean(githubUser && publicRepoFullName);

  // Warn only when publishing plain-text social posts (LinkedIn PDF Carousel does not need a warning)
  const linkedInTextToSend = generateLinkedInText(post, linkedinFormat === 'text');
  const xThreadPreview = generateXThread(post);
  const isSendingPlainLinkedInText =
    targetLinkedIn && authStatus.linkedin.connected && linkedinFormat === 'text';
  const isSendingXText = targetX && authStatus.x.connected;
  const xPreviewText =
    xFormat === 'thread'
      ? `${xThreadPreview.tweet1}\n${xThreadPreview.reply}`
      : xThreadPreview.tweet1;

  const plainSocialMarkdownWarnings = Array.from(
    new Set([
      ...(isSendingPlainLinkedInText ? detectMarkdownSyntax(linkedInTextToSend) : []),
      ...(isSendingXText ? detectMarkdownSyntax(xPreviewText) : []),
    ])
  );

  const triggerConfetti = () => {
    confetti({
      particleCount: 60,
      spread: 70,
      origin: { y: 0.7 },
    });
  };

  const handlePublish = async () => {
    setIsPublishing(true);
    setResults(null);
    setPublishError('');

    let generatedShareUrl = post.publicShareUrl;
    let movedFromPrivate = false;

    try {
      const publishResults: {
        linkedin?: { postUrl: string; message: string };
        x?: { postUrl: string; message: string };
        shareUrl?: string;
        movedFromPrivate?: boolean;
      } = {};

      // 0. Publish to Public GitHub Repo first if enabled so link can be shared
      if (canPublishPublicLink && alsoPublishPublicLink && githubUser) {
        const token = localStorage.getItem('ot_gh_token') || '';
        const publicTarget = parseOwnerAndRepo(publicRepoFullName, githubUser.login);
        const privateTarget = parseOwnerAndRepo(draftsRepoFullName, githubUser.login);

        if (token && publicTarget) {
          setPublishProgress(`Publishing post to ${publicRepoFullName} & creating share link...`);
          const pubRes = await publishDraftToPublicRepo({
            token,
            publicOwner: publicTarget.owner,
            publicRepo: publicTarget.repo,
            post,
            privateOwner: privateTarget?.owner,
            privateRepo: privateTarget?.repo,
            sourcePrivateSlug: post.id,
            removeFromPrivate: Boolean(
              privateTarget && `${privateTarget.owner}/${privateTarget.repo}` !== `${publicTarget.owner}/${publicTarget.repo}`
            ),
          });
          generatedShareUrl = pubRes.shareUrl;
          movedFromPrivate = pubRes.removedFromPrivate;
          publishResults.shareUrl = pubRes.shareUrl;
          publishResults.movedFromPrivate = pubRes.removedFromPrivate;
          onUpdatePost?.({
            id: pubRes.slug,
            savedAt: new Date().toISOString(),
            publishedRepo: publicRepoFullName,
            publicShareUrl: pubRes.shareUrl,
          });
        }
      }

      const linkedInBase = generateLinkedInText(post, linkedinFormat === 'text');
      const linkedInText = generatedShareUrl
        ? `${linkedInBase}\n\n🔍 Toggle between Polished & Raw Human Thinking:\n${generatedShareUrl}`
        : linkedInBase;
      const xThread = generateXThread(post);

      // 1. Publish to LinkedIn
      if (targetLinkedIn && authStatus.linkedin.connected) {
        setPublishProgress(
          linkedinFormat === 'carousel'
            ? 'Generating & uploading 2-slide interactive PDF to LinkedIn...'
            : 'Posting formatted text to LinkedIn feed...'
        );

        const res = await fetch('/api/publish/linkedin', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            text: linkedInText,
            hasCarousel: linkedinFormat === 'carousel',
            title: post.title,
          }),
        });
        const data = await res.json();
        if (data.success) {
          publishResults.linkedin = {
            postUrl: data.postUrl,
            message: data.message,
          };
          onRecordSocialPublish?.({
            platform: 'linkedin',
            format: linkedinFormat === 'carousel' ? 'PDF Carousel' : 'Text Post',
            publishedAt: data.publishedAt || new Date().toISOString(),
            postUrl: data.postUrl,
          });
          if (linkedinFormat === 'carousel') {
            onRecordArtifact?.({
              type: 'linkedin-pdf',
              label: 'LinkedIn PDF Carousel (1080x1350)',
              generatedAt: data.publishedAt || new Date().toISOString(),
            });
          } else {
            onRecordArtifact?.({
              type: 'linkedin-text',
              label: 'LinkedIn Text Post',
              generatedAt: data.publishedAt || new Date().toISOString(),
            });
          }
        }
      }

      // 2. Publish to X (Twitter)
      if (targetX && authStatus.x.connected) {
        setPublishProgress(
          xFormat === 'thread'
            ? 'Publishing Tweet 1 + Raw Brainstorm thread reply to X...'
            : 'Publishing hook tweet to X...'
        );

        const res = await fetch('/api/publish/x', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            tweet1: xThread.tweet1,
            reply: xFormat === 'thread' ? xThread.reply : undefined,
          }),
        });
        const data = await res.json();
        if (data.success) {
          publishResults.x = {
            postUrl: data.postUrl,
            message: data.message,
          };
          onRecordSocialPublish?.({
            platform: 'x',
            format: xFormat === 'thread' ? '2-Tweet Thread' : 'Single Tweet',
            publishedAt: data.publishedAt || new Date().toISOString(),
            postUrl: data.postUrl,
          });
          onRecordArtifact?.({
            type: 'x-thread',
            label: xFormat === 'thread' ? 'X (Twitter) 2-Tweet Thread' : 'X (Twitter) Single Tweet',
            generatedAt: data.publishedAt || new Date().toISOString(),
          });
        }
      }

      setResults(publishResults);
      triggerConfetti();
    } catch (err: any) {
      console.error('Publishing error:', err);
      setPublishError(err?.message || 'Publishing failed. Please check your configuration.');
    } finally {
      setIsPublishing(false);
      setPublishProgress('');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-6 bg-stone-950/60 backdrop-blur-sm animate-fadeIn"
      role="dialog"
      aria-modal="true"
      aria-labelledby="publish-modal-title"
    >
      <div className="w-full max-w-2xl bg-white border border-stone-200 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        
        {/* Modal Header */}
        <div className="px-4 sm:px-6 py-3.5 sm:py-4 border-b border-stone-200 flex items-center justify-between gap-2 bg-[#F4F1EA]">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="p-2 rounded-xl bg-teal-700 text-white shadow-sm shrink-0">
              <Send className="w-4 h-4" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h3 id="publish-modal-title" className="font-bold text-sm sm:text-base text-stone-900 truncate">1-Click Direct Publishing</h3>
              <p className="text-[11px] sm:text-xs text-stone-600 truncate">Post directly to LinkedIn &amp; X using connected OAuth accounts</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close 1-Click Direct Publishing modal"
            className="p-1.5 rounded-lg text-stone-500 hover:text-stone-900 hover:bg-stone-200/70 transition shrink-0"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Modal Content */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-5">
          
          {/* OAuth Explainer Banner */}
          <div className="p-3.5 rounded-xl bg-teal-50/70 border border-teal-200 text-xs text-stone-700 flex items-start gap-2.5">
            <ShieldCheck className="w-4 h-4 text-teal-700 shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <span className="font-bold text-stone-900">Single Sign-On &amp; Direct Publishing:</span>
              <p className="text-stone-600 mt-0.5 leading-relaxed">
                Signing in with your LinkedIn or X account grants posting permissions (<code className="text-amber-800 bg-white px-1 py-0.5 rounded border border-teal-200 text-[11px]">w_member_social</code> and <code className="text-teal-800 bg-white px-1 py-0.5 rounded border border-teal-200 text-[11px]">tweet.write</code>). This allows 1-click publishing directly from the app without any manual copy-pasting.
              </p>
            </div>
          </div>

          {/* CONNECTED ACCOUNTS GRID */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            
            {/* LinkedIn Account Card */}
            <div className="p-4 rounded-xl bg-[#FCFBF8] border border-stone-200 flex flex-col justify-between gap-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="w-7 h-7 rounded-lg bg-linkedin-blue flex items-center justify-center font-bold text-white text-xs">
                    in
                  </span>
                  <div>
                    <h4 className="text-xs font-bold text-stone-900">LinkedIn</h4>
                    <p className="text-[10px] text-stone-500">
                      {authStatus.linkedin.connected ? 'Account Connected' : 'Not Connected'}
                    </p>
                  </div>
                </div>
                {authStatus.linkedin.connected ? (
                  <span className="flex items-center gap-1 text-[11px] text-teal-700 font-semibold">
                    <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" /> Connected
                  </span>
                ) : (
                  <span className="text-[11px] text-stone-500">Ready</span>
                )}
              </div>

              {authStatus.linkedin.connected ? (
                <div className="pt-2 border-t border-stone-200 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <img
                      src={authStatus.linkedin.avatar}
                      alt={authStatus.linkedin.name}
                      className="w-6 h-6 rounded-full object-cover"
                    />
                    <span className="text-xs text-stone-800 font-medium truncate max-w-[120px]">
                      {authStatus.linkedin.name}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDisconnect('linkedin')}
                    className="text-[11px] font-semibold text-red-700 hover:underline"
                  >
                    Disconnect
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => onConnect('linkedin')}
                  className="w-full py-2 rounded-lg bg-linkedin-blue hover:bg-linkedin-hover text-white text-xs font-semibold transition flex items-center justify-center gap-1.5 shadow-sm"
                >
                  <span>Connect LinkedIn</span>
                </button>
              )}
            </div>

            {/* X (Twitter) Account Card */}
            <div className="p-4 rounded-xl bg-[#FCFBF8] border border-stone-200 flex flex-col justify-between gap-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="w-7 h-7 rounded-lg bg-stone-900 flex items-center justify-center font-bold text-white text-xs">
                    𝕏
                  </span>
                  <div>
                    <h4 className="text-xs font-bold text-stone-900">X (Twitter)</h4>
                    <p className="text-[10px] text-stone-500">
                      {authStatus.x.connected ? 'Account Connected' : 'Not Connected'}
                    </p>
                  </div>
                </div>
                {authStatus.x.connected ? (
                  <span className="flex items-center gap-1 text-[11px] text-teal-700 font-semibold">
                    <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" /> Connected
                  </span>
                ) : (
                  <span className="text-[11px] text-stone-500">Ready</span>
                )}
              </div>

              {authStatus.x.connected ? (
                <div className="pt-2 border-t border-stone-200 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <img
                      src={authStatus.x.avatar}
                      alt={authStatus.x.name}
                      className="w-6 h-6 rounded-full object-cover"
                    />
                    <span className="text-xs text-stone-800 font-medium truncate max-w-[120px]">
                      {authStatus.x.handle}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDisconnect('x')}
                    className="text-[11px] font-semibold text-red-700 hover:underline"
                  >
                    Disconnect
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => onConnect('x')}
                  className="w-full py-2 rounded-lg bg-stone-900 hover:bg-stone-800 text-white text-xs font-semibold transition flex items-center justify-center gap-1.5"
                >
                  <span>Connect X</span>
                </button>
              )}
            </div>

          </div>

          {/* PUBLISHING OPTIONS */}
          <div className="space-y-4 pt-2">
            <h4 className="text-xs font-bold uppercase tracking-wider text-stone-500">
              Publishing Configuration
            </h4>

            {/* LinkedIn Options */}
            <div className={`p-4 rounded-xl border transition ${
              targetLinkedIn && authStatus.linkedin.connected
                ? 'bg-[#FCFBF8] border-blue-300'
                : 'bg-[#F4F1EA]/60 border-stone-200 opacity-65'
            }`}>
              <div className="flex items-center justify-between mb-3">
                <label className="flex items-center gap-2 text-xs font-bold text-stone-900 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={targetLinkedIn && authStatus.linkedin.connected}
                    disabled={!authStatus.linkedin.connected}
                    onChange={(e) => setTargetLinkedIn(e.target.checked)}
                    className="w-4 h-4 rounded text-linkedin-blue focus:ring-blue-500 bg-white border-stone-300"
                  />
                  <span>Publish to LinkedIn</span>
                </label>
                <span className="text-[11px] text-linkedin-blue font-mono font-semibold">
                  {linkedinFormat === 'carousel' ? 'In-Feed Flip Document' : 'Text Fold'}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                <button
                  type="button"
                  disabled={!targetLinkedIn || !authStatus.linkedin.connected}
                  onClick={() => setLinkedinFormat('carousel')}
                  className={`p-2.5 rounded-lg border text-left transition ${
                    linkedinFormat === 'carousel'
                      ? 'bg-blue-50 border-blue-400 text-blue-950'
                      : 'bg-white border-stone-200 text-stone-600'
                  }`}
                >
                  <p className="font-semibold flex items-center gap-1 text-[11px]">
                    <FileText className="w-3.5 h-3.5 text-linkedin-blue" aria-hidden="true" /> PDF Carousel (Recommended)
                  </p>
                  <p className="text-[10px] text-stone-500 mt-1">
                    Readers click arrows in feed to flip between polished &amp; raw
                  </p>
                </button>

                <button
                  type="button"
                  disabled={!targetLinkedIn || !authStatus.linkedin.connected}
                  onClick={() => setLinkedinFormat('text')}
                  className={`p-2.5 rounded-lg border text-left transition ${
                    linkedinFormat === 'text'
                      ? 'bg-blue-50 border-blue-400 text-blue-950'
                      : 'bg-white border-stone-200 text-stone-600'
                  }`}
                >
                  <p className="font-semibold flex items-center gap-1 text-[11px]">
                    <Layers className="w-3.5 h-3.5 text-linkedin-blue" aria-hidden="true" /> Structured Text Post
                  </p>
                  <p className="text-[10px] text-stone-500 mt-1">
                    Raw thinking placed under &ldquo;...see more&rdquo; fold
                  </p>
                </button>
              </div>
            </div>

            {/* X (Twitter) Options */}
            <div className={`p-4 rounded-xl border transition ${
              targetX && authStatus.x.connected
                ? 'bg-[#FCFBF8] border-stone-400'
                : 'bg-[#F4F1EA]/60 border-stone-200 opacity-65'
            }`}>
              <div className="flex items-center justify-between mb-3">
                <label className="flex items-center gap-2 text-xs font-bold text-stone-900 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={targetX && authStatus.x.connected}
                    disabled={!authStatus.x.connected}
                    onChange={(e) => setTargetX(e.target.checked)}
                    className="w-4 h-4 rounded text-stone-900 focus:ring-stone-700 bg-white border-stone-300"
                  />
                  <span>Publish to X (Twitter)</span>
                </label>
                <span className="text-[11px] text-stone-700 font-mono font-semibold">
                  {xFormat === 'thread' ? '2-Tweet Thread' : 'Single Tweet'}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                <button
                  type="button"
                  disabled={!targetX || !authStatus.x.connected}
                  onClick={() => setXFormat('thread')}
                  className={`p-2.5 rounded-lg border text-left transition ${
                    xFormat === 'thread'
                      ? 'bg-stone-100 border-stone-900 text-stone-950'
                      : 'bg-white border-stone-200 text-stone-600'
                  }`}
                >
                  <p className="font-semibold flex items-center gap-1 text-[11px]">
                    <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" /> 2-Tweet Thread (Recommended)
                  </p>
                  <p className="text-[10px] text-stone-500 mt-1">
                    Tweet 1: Polished Hook • Tweet 2 (Reply): Raw Brainstorm
                  </p>
                </button>

                <button
                  type="button"
                  disabled={!targetX || !authStatus.x.connected}
                  onClick={() => setXFormat('single')}
                  className={`p-2.5 rounded-lg border text-left transition ${
                    xFormat === 'single'
                      ? 'bg-stone-100 border-stone-900 text-stone-950'
                      : 'bg-white border-stone-200 text-stone-600'
                  }`}
                >
                  <p className="font-semibold flex items-center gap-1 text-[11px]">
                    <span>𝕏</span> Single Tweet
                  </p>
                  <p className="text-[10px] text-stone-500 mt-1">
                    Post concise polished takeaway within 280 chars
                  </p>
                </button>
              </div>
            </div>

            {/* Public GitHub Repo Share Link Option */}
            <div className={`p-4 rounded-xl border transition ${
              canPublishPublicLink && alsoPublishPublicLink
                ? 'bg-teal-50 border-teal-300'
                : 'bg-[#FCFBF8] border-stone-200'
            }`}>
              <div className="flex items-start justify-between gap-2">
                <label className="flex items-start gap-2 text-xs font-bold text-stone-900 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={canPublishPublicLink && alsoPublishPublicLink}
                    disabled={!canPublishPublicLink}
                    onChange={(e) => setAlsoPublishPublicLink(e.target.checked)}
                    className="mt-0.5 w-4 h-4 rounded text-teal-700 focus:ring-teal-600 bg-white border-stone-300"
                  />
                  <div>
                    <span className="flex items-center gap-1.5">
                      <Globe className="w-3.5 h-3.5 text-teal-700" aria-hidden="true" />
                      Move to Public Repo &amp; Create Shareable Link
                    </span>
                    <p className="text-[11px] font-normal text-stone-600 mt-0.5">
                      {canPublishPublicLink
                        ? `Publishes to ${publicRepoFullName} so anyone can click and toggle between Polished & Raw without logging in.`
                        : 'Configure a Public Published Repo in your GitHub Account bubble to enable zero-login share links.'}
                    </p>
                  </div>
                </label>
              </div>
            </div>

          </div>

          {plainSocialMarkdownWarnings.length > 0 && (
            <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-950 text-xs flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
              <div className="space-y-1">
                <p className="font-bold text-amber-900">
                  Rich text / Markdown may not render in social feed posts
                </p>
                <p className="text-amber-900/90 leading-relaxed">
                  Detected {plainSocialMarkdownWarnings.join(', ')}. Standard{' '}
                  {isSendingPlainLinkedInText && isSendingXText
                    ? 'LinkedIn text posts and X posts'
                    : isSendingPlainLinkedInText
                    ? 'LinkedIn text posts'
                    : 'X posts'}{' '}
                  render plain text only, so Markdown syntax will appear literally. You can still post as-is, switch to plain text, or use the <strong>LinkedIn PDF Carousel</strong> format.
                </p>
              </div>
            </div>
          )}

          {publishError && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-red-600" aria-hidden="true" />
              <span>{publishError}</span>
            </div>
          )}

          {/* Results Feedback Card */}
          {results && (
            <div className="p-4 rounded-xl bg-teal-50 border border-teal-200 text-teal-950 text-xs space-y-2.5 animate-fadeIn">
              <p className="font-bold flex items-center gap-1.5 text-teal-800">
                <CheckCircle2 className="w-4 h-4 text-teal-700" aria-hidden="true" /> Published Successfully!
              </p>
              {results.shareUrl && (
                <div className="p-2.5 rounded-lg bg-white border border-teal-200 space-y-1.5">
                  <p className="text-[11px] font-semibold text-teal-800 flex items-center gap-1">
                    <Link2 className="w-3.5 h-3.5" aria-hidden="true" />
                    Public Share Link {results.movedFromPrivate ? '(Moved from Private Drafts)' : ''}:
                  </p>
                  <div className="flex items-center gap-2">
                    <input
                      aria-label="Published public share link"
                      type="text"
                      readOnly
                      value={results.shareUrl}
                      className="flex-1 text-[11px] font-mono bg-[#FCFBF8] border border-stone-200 rounded px-2 py-1 text-stone-800 min-w-0"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(results.shareUrl!);
                        setCopiedShareUrl(true);
                        setTimeout(() => setCopiedShareUrl(false), 2000);
                      }}
                      className="px-2.5 py-1 rounded bg-teal-700 hover:bg-teal-800 text-white text-[11px] font-semibold inline-flex items-center gap-1 shrink-0"
                    >
                      {copiedShareUrl ? <Check className="w-3 h-3" aria-hidden="true" /> : <Copy className="w-3 h-3" aria-hidden="true" />}
                      <span>{copiedShareUrl ? 'Copied' : 'Copy'}</span>
                    </button>
                  </div>
                </div>
              )}
              <div className="space-y-1.5 pt-1">
                {results.linkedin && (
                  <div className="flex items-center justify-between">
                    <span>LinkedIn: {results.linkedin.message}</span>
                    <a
                      href={results.linkedin.postUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-linkedin-blue hover:underline flex items-center gap-1 font-semibold"
                    >
                      View Post <ExternalLink className="w-3 h-3" aria-hidden="true" />
                    </a>
                  </div>
                )}
                {results.x && (
                  <div className="flex items-center justify-between">
                    <span>X: {results.x.message}</span>
                    <a
                      href={results.x.postUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-teal-700 hover:underline flex items-center gap-1 font-semibold"
                    >
                      View Tweet <ExternalLink className="w-3 h-3" aria-hidden="true" />
                    </a>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Progress Indicator */}
          {isPublishing && (
            <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 flex items-center gap-3 text-xs text-amber-900">
              <RefreshCw className="w-4 h-4 animate-spin text-amber-700" aria-hidden="true" />
              <span>{publishProgress}</span>
            </div>
          )}

        </div>

        {/* Modal Footer */}
        <div className="px-6 py-4 border-t border-stone-200 bg-[#F4F1EA] flex items-center justify-between">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg text-xs font-semibold text-stone-600 hover:text-stone-900 transition"
          >
            Close
          </button>

          <button
            type="button"
            onClick={handlePublish}
            disabled={
              isPublishing ||
              ((!targetLinkedIn || !authStatus.linkedin.connected) &&
                (!targetX || !authStatus.x.connected) &&
                !(canPublishPublicLink && alsoPublishPublicLink))
            }
            className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-bold text-xs sm:text-sm shadow-sm disabled:opacity-50 disabled:cursor-not-allowed transition"
          >
            <Send className="w-4 h-4" aria-hidden="true" />
            <span>{isPublishing ? 'Publishing...' : 'Publish Now (1-Click)'}</span>
          </button>
        </div>

      </div>
    </div>
  );
};
