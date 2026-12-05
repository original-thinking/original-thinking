import React, { useState } from 'react';
import {
  X, Send, CheckCircle2, AlertCircle, ExternalLink, RefreshCw,
  ShieldCheck, FileText, MessageSquare, Layers, Globe, Link2, Copy, Check
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { PostData, AuthStatus, SocialPublishRecord, ArtifactRecord } from '../types';
import { generateLinkedInText, generateXThread } from '../utils/formatters';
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
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-6 bg-slate-950/80 backdrop-blur-sm animate-fadeIn">
      <div className="w-full max-w-2xl bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        
        {/* Modal Header */}
        <div className="px-4 sm:px-6 py-3.5 sm:py-4 border-b border-slate-800 flex items-center justify-between gap-2 bg-slate-950/60">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="p-2 rounded-xl bg-gradient-to-tr from-blue-600 via-sky-500 to-amber-500 text-white shadow-md shrink-0">
              <Send className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="font-bold text-sm sm:text-base text-white truncate">1-Click Direct Publishing</h3>
              <p className="text-[11px] sm:text-xs text-slate-400 truncate">Post directly to LinkedIn & X using connected OAuth accounts</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Content */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-5">
          
          {/* OAuth Explainer Banner */}
          <div className="p-3.5 rounded-xl bg-indigo-500/10 border border-indigo-500/20 text-xs text-indigo-200 flex items-start gap-2.5">
            <ShieldCheck className="w-4 h-4 text-indigo-400 shrink-0 mt-0.5" />
            <div>
              <span className="font-semibold text-white">Single Sign-On & Direct Publishing:</span>
              <p className="text-slate-300 mt-0.5">
                Signing in with your LinkedIn or X account grants posting permissions (<code className="text-amber-300 text-[11px]">w_member_social</code> and <code className="text-sky-300 text-[11px]">tweet.write</code>). This allows 1-click publishing directly from the app without any manual copy-pasting.
              </p>
            </div>
          </div>

          {/* CONNECTED ACCOUNTS GRID */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            
            {/* LinkedIn Account Card */}
            <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 flex flex-col justify-between gap-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="w-7 h-7 rounded-lg bg-blue-600 flex items-center justify-center font-bold text-white text-xs">
                    in
                  </span>
                  <div>
                    <h4 className="text-xs font-semibold text-white">LinkedIn</h4>
                    <p className="text-[10px] text-slate-400">
                      {authStatus.linkedin.connected ? 'Account Connected' : 'Not Connected'}
                    </p>
                  </div>
                </div>
                {authStatus.linkedin.connected ? (
                  <span className="flex items-center gap-1 text-[11px] text-emerald-400 font-medium">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Connected
                  </span>
                ) : (
                  <span className="text-[11px] text-slate-500">Ready</span>
                )}
              </div>

              {authStatus.linkedin.connected ? (
                <div className="pt-2 border-t border-slate-900 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <img
                      src={authStatus.linkedin.avatar}
                      alt={authStatus.linkedin.name}
                      className="w-6 h-6 rounded-full object-cover"
                    />
                    <span className="text-xs text-slate-300 font-medium truncate max-w-[120px]">
                      {authStatus.linkedin.name}
                    </span>
                  </div>
                  <button
                    onClick={() => onDisconnect('linkedin')}
                    className="text-[11px] text-red-400 hover:underline"
                  >
                    Disconnect
                  </button>
                </div>
              ) : (
                <button
                  onClick={() => onConnect('linkedin')}
                  className="w-full py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold transition flex items-center justify-center gap-1.5 shadow-md shadow-blue-600/20"
                >
                  <span>Connect LinkedIn</span>
                </button>
              )}
            </div>

            {/* X (Twitter) Account Card */}
            <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 flex flex-col justify-between gap-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="w-7 h-7 rounded-lg bg-slate-800 flex items-center justify-center font-bold text-white text-xs border border-slate-700">
                    𝕏
                  </span>
                  <div>
                    <h4 className="text-xs font-semibold text-white">X (Twitter)</h4>
                    <p className="text-[10px] text-slate-400">
                      {authStatus.x.connected ? 'Account Connected' : 'Not Connected'}
                    </p>
                  </div>
                </div>
                {authStatus.x.connected ? (
                  <span className="flex items-center gap-1 text-[11px] text-emerald-400 font-medium">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Connected
                  </span>
                ) : (
                  <span className="text-[11px] text-slate-500">Ready</span>
                )}
              </div>

              {authStatus.x.connected ? (
                <div className="pt-2 border-t border-slate-900 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <img
                      src={authStatus.x.avatar}
                      alt={authStatus.x.name}
                      className="w-6 h-6 rounded-full object-cover"
                    />
                    <span className="text-xs text-slate-300 font-medium truncate max-w-[120px]">
                      {authStatus.x.handle}
                    </span>
                  </div>
                  <button
                    onClick={() => onDisconnect('x')}
                    className="text-[11px] text-red-400 hover:underline"
                  >
                    Disconnect
                  </button>
                </div>
              ) : (
                <button
                  onClick={() => onConnect('x')}
                  className="w-full py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold border border-slate-700 transition flex items-center justify-center gap-1.5"
                >
                  <span>Connect X</span>
                </button>
              )}
            </div>

          </div>

          {/* PUBLISHING OPTIONS */}
          <div className="space-y-4 pt-2">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Publishing Configuration
            </h4>

            {/* LinkedIn Options */}
            <div className={`p-4 rounded-xl border transition ${
              targetLinkedIn && authStatus.linkedin.connected
                ? 'bg-slate-950/80 border-blue-500/40'
                : 'bg-slate-950/30 border-slate-800/60 opacity-60'
            }`}>
              <div className="flex items-center justify-between mb-3">
                <label className="flex items-center gap-2 text-xs font-semibold text-white cursor-pointer">
                  <input
                    type="checkbox"
                    checked={targetLinkedIn && authStatus.linkedin.connected}
                    disabled={!authStatus.linkedin.connected}
                    onChange={(e) => setTargetLinkedIn(e.target.checked)}
                    className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500 bg-slate-800 border-slate-700"
                  />
                  <span>Publish to LinkedIn</span>
                </label>
                <span className="text-[11px] text-blue-400 font-mono">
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
                      ? 'bg-blue-600/20 border-blue-500 text-blue-200'
                      : 'bg-slate-900 border-slate-800 text-slate-400'
                  }`}
                >
                  <p className="font-semibold flex items-center gap-1 text-[11px]">
                    <FileText className="w-3.5 h-3.5" /> PDF Carousel (Recommended)
                  </p>
                  <p className="text-[10px] text-slate-400 mt-1">
                    Readers click arrows in feed to flip between polished & raw
                  </p>
                </button>

                <button
                  type="button"
                  disabled={!targetLinkedIn || !authStatus.linkedin.connected}
                  onClick={() => setLinkedinFormat('text')}
                  className={`p-2.5 rounded-lg border text-left transition ${
                    linkedinFormat === 'text'
                      ? 'bg-blue-600/20 border-blue-500 text-blue-200'
                      : 'bg-slate-900 border-slate-800 text-slate-400'
                  }`}
                >
                  <p className="font-semibold flex items-center gap-1 text-[11px]">
                    <Layers className="w-3.5 h-3.5" /> Structured Text Post
                  </p>
                  <p className="text-[10px] text-slate-400 mt-1">
                    Raw thinking placed under "...see more" fold
                  </p>
                </button>
              </div>
            </div>

            {/* X (Twitter) Options */}
            <div className={`p-4 rounded-xl border transition ${
              targetX && authStatus.x.connected
                ? 'bg-slate-950/80 border-sky-500/40'
                : 'bg-slate-950/30 border-slate-800/60 opacity-60'
            }`}>
              <div className="flex items-center justify-between mb-3">
                <label className="flex items-center gap-2 text-xs font-semibold text-white cursor-pointer">
                  <input
                    type="checkbox"
                    checked={targetX && authStatus.x.connected}
                    disabled={!authStatus.x.connected}
                    onChange={(e) => setTargetX(e.target.checked)}
                    className="w-4 h-4 rounded text-sky-600 focus:ring-sky-500 bg-slate-800 border-slate-700"
                  />
                  <span>Publish to X (Twitter)</span>
                </label>
                <span className="text-[11px] text-sky-400 font-mono">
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
                      ? 'bg-sky-600/20 border-sky-500 text-sky-200'
                      : 'bg-slate-900 border-slate-800 text-slate-400'
                  }`}
                >
                  <p className="font-semibold flex items-center gap-1 text-[11px]">
                    <MessageSquare className="w-3.5 h-3.5" /> 2-Tweet Thread (Recommended)
                  </p>
                  <p className="text-[10px] text-slate-400 mt-1">
                    Tweet 1: Polished Hook • Tweet 2 (Reply): Raw Brainstorm
                  </p>
                </button>

                <button
                  type="button"
                  disabled={!targetX || !authStatus.x.connected}
                  onClick={() => setXFormat('single')}
                  className={`p-2.5 rounded-lg border text-left transition ${
                    xFormat === 'single'
                      ? 'bg-sky-600/20 border-sky-500 text-sky-200'
                      : 'bg-slate-900 border-slate-800 text-slate-400'
                  }`}
                >
                  <p className="font-semibold flex items-center gap-1 text-[11px]">
                    <span>𝕏</span> Single Tweet
                  </p>
                  <p className="text-[10px] text-slate-400 mt-1">
                    Post concise polished takeaway within 280 chars
                  </p>
                </button>
              </div>
            </div>

            {/* Public GitHub Repo Share Link Option */}
            <div className={`p-4 rounded-xl border transition ${
              canPublishPublicLink && alsoPublishPublicLink
                ? 'bg-emerald-500/10 border-emerald-500/40'
                : 'bg-slate-950/50 border-slate-800/80'
            }`}>
              <div className="flex items-start justify-between gap-2">
                <label className="flex items-start gap-2 text-xs font-semibold text-white cursor-pointer">
                  <input
                    type="checkbox"
                    checked={canPublishPublicLink && alsoPublishPublicLink}
                    disabled={!canPublishPublicLink}
                    onChange={(e) => setAlsoPublishPublicLink(e.target.checked)}
                    className="mt-0.5 w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500 bg-slate-800 border-slate-700"
                  />
                  <div>
                    <span className="flex items-center gap-1.5">
                      <Globe className="w-3.5 h-3.5 text-emerald-400" />
                      Move to Public Repo &amp; Create Shareable Link
                    </span>
                    <p className="text-[11px] font-normal text-slate-400 mt-0.5">
                      {canPublishPublicLink
                        ? `Publishes to ${publicRepoFullName} so anyone can click and toggle between Polished & Raw without logging in.`
                        : 'Configure a Public Published Repo in your GitHub Account bubble to enable zero-login share links.'}
                    </p>
                  </div>
                </label>
              </div>
            </div>

          </div>

          {publishError && (
            <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-300 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{publishError}</span>
            </div>
          )}

          {/* Results Feedback Card */}
          {results && (
            <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-200 text-xs space-y-2.5 animate-fadeIn">
              <p className="font-bold flex items-center gap-1.5 text-emerald-300">
                <CheckCircle2 className="w-4 h-4" /> Published Successfully!
              </p>
              {results.shareUrl && (
                <div className="p-2.5 rounded-lg bg-slate-950 border border-emerald-500/30 space-y-1.5">
                  <p className="text-[11px] font-semibold text-emerald-300 flex items-center gap-1">
                    <Link2 className="w-3.5 h-3.5" />
                    Public Share Link {results.movedFromPrivate ? '(Moved from Private Drafts)' : ''}:
                  </p>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      readOnly
                      value={results.shareUrl}
                      className="flex-1 text-[11px] font-mono bg-slate-900 border border-slate-800 rounded px-2 py-1 text-slate-200 min-w-0"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(results.shareUrl!);
                        setCopiedShareUrl(true);
                        setTimeout(() => setCopiedShareUrl(false), 2000);
                      }}
                      className="px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-semibold inline-flex items-center gap-1 shrink-0"
                    >
                      {copiedShareUrl ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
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
                      className="text-blue-400 hover:underline flex items-center gap-1 font-semibold"
                    >
                      View Post <ExternalLink className="w-3 h-3" />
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
                      className="text-sky-400 hover:underline flex items-center gap-1 font-semibold"
                    >
                      View Tweet <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Progress Indicator */}
          {isPublishing && (
            <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 flex items-center gap-3 text-xs text-amber-300 animate-pulse">
              <RefreshCw className="w-4 h-4 animate-spin text-amber-400" />
              <span>{publishProgress}</span>
            </div>
          )}

        </div>

        {/* Modal Footer */}
        <div className="px-6 py-4 border-t border-slate-800 bg-slate-950/60 flex items-center justify-between">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-lg text-xs font-medium text-slate-400 hover:text-white transition"
          >
            Close
          </button>

          <button
            onClick={handlePublish}
            disabled={
              isPublishing ||
              ((!targetLinkedIn || !authStatus.linkedin.connected) &&
                (!targetX || !authStatus.x.connected) &&
                !(canPublishPublicLink && alsoPublishPublicLink))
            }
            className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 via-indigo-600 to-amber-500 hover:from-blue-500 hover:to-amber-400 text-white font-bold text-xs sm:text-sm shadow-lg shadow-indigo-600/20 disabled:opacity-50 disabled:cursor-not-allowed transition hover:scale-[1.02] active:scale-[0.98]"
          >
            <Send className="w-4 h-4" />
            <span>{isPublishing ? 'Publishing...' : 'Publish Now (1-Click)'}</span>
          </button>
        </div>

      </div>
    </div>
  );
};
