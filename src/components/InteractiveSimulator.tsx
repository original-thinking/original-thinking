import React, { useState, useEffect } from 'react';
import {
  Sparkles, Brain, ThumbsUp, MessageSquare, Repeat2, Send,
  Heart, Bookmark, BarChart2, Globe, ArrowRight, ArrowLeft,
  Layers, ShieldCheck, Smartphone, Monitor
} from 'lucide-react';
import { PostData, Platform, ToggleState, DeviceMode } from '../types';

interface InteractiveSimulatorProps {
  post: PostData;
  deviceMode: DeviceMode;
  onToggleDeviceMode?: () => void;
}

export const InteractiveSimulator: React.FC<InteractiveSimulatorProps> = ({
  post,
  deviceMode,
  onToggleDeviceMode,
}) => {
  const [platform, setPlatform] = useState<Platform>('linkedin');
  const [toggleState, setToggleState] = useState<ToggleState>('polished');
  const [activeSlide, setActiveSlide] = useState<number>(1);
  const [likes, setLikes] = useState(142);
  const [hasLiked, setHasLiked] = useState(false);

  // Keyboard shortcut: Press T or Space to toggle
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Don't trigger if user is typing in input or textarea
      if (['INPUT', 'TEXTAREA'].includes((e.target as HTMLElement).tagName)) {
        return;
      }
      if (e.key === 't' || e.key === 'T') {
        e.preventDefault();
        setToggleState((prev) => (prev === 'polished' ? 'raw' : 'polished'));
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Sync carousel slide with toggle
  const handleToggle = (state: ToggleState) => {
    setToggleState(state);
    setActiveSlide(state === 'polished' ? 1 : 2);
  };

  const handleNextSlide = () => {
    if (activeSlide === 1) {
      setActiveSlide(2);
      setToggleState('raw');
    } else {
      setActiveSlide(1);
      setToggleState('polished');
    }
  };

  const handleLike = () => {
    if (hasLiked) {
      setLikes(likes - 1);
      setHasLiked(false);
    } else {
      setLikes(likes + 1);
      setHasLiked(true);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      {/* Platform & Simulation Controls */}
      <div className="bg-white border border-stone-200 rounded-2xl p-3 sm:p-4 shadow-sm flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        {/* Platform Tabs */}
        <div className="grid grid-cols-3 sm:inline-flex items-center gap-1.5 p-1 bg-[#F4F1EA] rounded-xl border border-stone-200">
          <button
            type="button"
            onClick={() => setPlatform('linkedin')}
            className={`flex items-center justify-center gap-1.5 sm:gap-2 px-2.5 sm:px-3.5 py-1.5 rounded-lg text-xs font-semibold transition whitespace-nowrap ${
              platform === 'linkedin'
                ? 'bg-linkedin-blue text-white shadow-sm'
                : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            <span className="font-bold">in</span>
            <span className="sm:hidden">LinkedIn</span>
            <span className="hidden sm:inline">LinkedIn Feed</span>
          </button>

          <button
            type="button"
            onClick={() => setPlatform('x')}
            className={`flex items-center justify-center gap-1.5 sm:gap-2 px-2.5 sm:px-3.5 py-1.5 rounded-lg text-xs font-semibold transition whitespace-nowrap ${
              platform === 'x'
                ? 'bg-stone-900 text-white shadow-sm'
                : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            <span className="font-bold text-sm">𝕏</span>
            <span className="sm:hidden">X</span>
            <span className="hidden sm:inline">X (Twitter)</span>
          </button>

          <button
            type="button"
            onClick={() => setPlatform('embed')}
            className={`flex items-center justify-center gap-1.5 sm:gap-2 px-2.5 sm:px-3.5 py-1.5 rounded-lg text-xs font-semibold transition whitespace-nowrap ${
              platform === 'embed'
                ? 'bg-teal-700 text-white shadow-sm'
                : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            <Layers className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="sm:hidden">Embed</span>
            <span className="hidden sm:inline">Smart Embed</span>
          </button>
        </div>

        {/* PRIMARY INTERACTIVE TOGGLE SWITCH + DEVICE PREVIEW */}
        <div className="flex flex-wrap items-center justify-between lg:justify-end gap-2.5">
          {onToggleDeviceMode && (
            <button
              type="button"
              onClick={onToggleDeviceMode}
              className="hidden md:inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-xl bg-[#FCFBF8] border border-stone-200 text-xs font-medium text-stone-700 hover:bg-[#F4F1EA] hover:text-stone-900 transition"
              title={`Switch to ${deviceMode === 'desktop' ? 'Mobile' : 'Desktop'} Preview`}
            >
              {deviceMode === 'desktop' ? (
                <>
                  <Smartphone className="w-3.5 h-3.5 text-teal-700" aria-hidden="true" />
                  <span>Mobile Width</span>
                </>
              ) : (
                <>
                  <Monitor className="w-3.5 h-3.5 text-amber-600" aria-hidden="true" />
                  <span>Desktop Width</span>
                </>
              )}
            </button>
          )}

          <span className="text-xs text-stone-500 font-medium hidden xl:inline-flex items-center gap-1">
            <span className="kbd px-1.5 py-0.5 rounded bg-[#F4F1EA] text-[10px] text-stone-700 font-mono border border-stone-300">T</span>
            Toggle View:
          </span>

          <div className="relative grid grid-cols-2 sm:inline-flex w-full sm:w-auto p-1 bg-[#F4F1EA] border border-stone-200 rounded-xl">
            <button
              type="button"
              onClick={() => handleToggle('polished')}
              className={`flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all duration-300 whitespace-nowrap ${
                toggleState === 'polished'
                  ? 'bg-teal-700 text-white shadow-sm'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              <span>AI Polished</span>
            </button>

            <button
              type="button"
              onClick={() => handleToggle('raw')}
              className={`flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all duration-300 whitespace-nowrap ${
                toggleState === 'raw'
                  ? 'bg-amber-500 text-stone-950 font-bold shadow-sm'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              <Brain className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Raw Thinking</span>
            </button>
          </div>
        </div>
      </div>

      {/* FEED SIMULATOR WRAPPER */}
      <div className="flex justify-center p-2 sm:p-6 bg-[#F4F1EA] border border-stone-200 rounded-3xl min-h-[480px] sm:min-h-[600px] items-start">
        <div
          className={`w-full transition-all duration-300 ${
            deviceMode === 'mobile' ? 'max-w-[390px]' : 'max-w-[620px]'
          }`}
        >
          {/* ======================================================================= */}
          {/* 1. LINKEDIN FEED SIMULATION */}
          {/* ======================================================================= */}
          {platform === 'linkedin' && (
            <div className="bg-white text-stone-900 rounded-2xl border border-stone-200 shadow-lg overflow-hidden font-sans">
              
              {/* LinkedIn Post Header */}
              <div className="p-4 flex items-start justify-between border-b border-stone-100">
                <div className="flex items-start gap-3">
                  <img
                    src={post.authorAvatar}
                    alt={post.authorName}
                    className="w-12 h-12 rounded-full object-cover ring-2 ring-stone-200"
                    onError={(e) => {
                      (e.target as HTMLImageElement).src = `https://ui-avatars.com/api/?name=${encodeURIComponent(post.authorName)}&background=0a66c2&color=fff`;
                    }}
                  />
                  <div>
                    <div className="flex items-center gap-1.5">
                      <span className="font-semibold text-sm text-stone-900 hover:text-linkedin-blue hover:underline cursor-pointer">
                        {post.authorName}
                      </span>
                      <span className="text-[11px] text-stone-500">• 1st</span>
                    </div>
                    <p className="text-xs text-stone-500 line-clamp-1 max-w-[260px] sm:max-w-xs">
                      {post.authorTitle}
                    </p>
                    <div className="flex items-center gap-1 text-[11px] text-stone-400 mt-0.5">
                      <span>2h • Edited •</span>
                      <Globe className="w-3 h-3 text-stone-400" aria-hidden="true" />
                    </div>
                  </div>
                </div>

                <button type="button" className="flex items-center gap-1 text-xs font-semibold text-linkedin-blue hover:bg-blue-50 px-3 py-1 rounded-full transition">
                  + Follow
                </button>
              </div>

              {/* In-Feed Interactive Flip Header Banner */}
              <div className="bg-[#FCFBF8] border-b border-stone-200 px-3 sm:px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="flex h-2 w-2 relative shrink-0" aria-hidden="true">
                    <span className="motion-safe:animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-amber-500"></span>
                  </span>
                  <span className="text-[11px] font-medium text-stone-600 hidden sm:inline">
                    Dual-Layer Post:
                  </span>
                  <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full truncate ${
                    toggleState === 'polished' 
                      ? 'bg-teal-50 text-teal-800 border border-teal-200'
                      : 'bg-amber-100 text-amber-900 border border-amber-300'
                  }`}>
                    {toggleState === 'polished' ? 'Slide 1: Polished Post' : 'Slide 2: Raw Origin'}
                  </span>
                </div>

                {/* Flip Slide Button (Simulating LinkedIn In-Feed Carousel) */}
                <button
                  type="button"
                  onClick={handleNextSlide}
                  className="flex items-center gap-1 text-xs font-semibold text-amber-800 hover:text-amber-950 bg-amber-100 hover:bg-amber-200/80 px-2.5 py-1 rounded-lg transition shrink-0"
                  title="Click to flip slide right here in feed"
                >
                  <span>{activeSlide === 1 ? 'Flip to Raw' : 'Flip to Polished'}</span>
                  <ArrowRight className="w-3 h-3" aria-hidden="true" />
                </button>
              </div>

              {/* DYNAMIC POST CONTENT BODY (Transitions between Polished and Raw) */}
              <div className="relative min-h-[320px] transition-all duration-300">
                {toggleState === 'polished' ? (
                  // POLISHED CONTENT VIEW
                  <div className="p-4 sm:p-5 text-sm sm:text-[15px] leading-relaxed text-stone-800 whitespace-pre-line space-y-3">
                    <p>{post.polishedContent}</p>
                    <div className="pt-2 text-xs font-semibold text-linkedin-blue space-x-2">
                      {post.tags.map((tag, i) => (
                        <span key={i} className="hover:underline cursor-pointer">{tag}</span>
                      ))}
                    </div>
                  </div>
                ) : (
                  // RAW HUMAN THINKING VIEW (Paper / Notes Aesthetic)
                  <div className="p-4 sm:p-6 bg-[#fefce8] text-stone-900 border-y-2 border-amber-400 shadow-inner relative overflow-hidden transition-all duration-300">
                    {/* Notebook Top Tape Accent */}
                    <div className="absolute top-0 left-1/2 -translate-x-1/2 w-28 h-4 bg-amber-300/60 rounded-b shadow-sm border border-amber-400/40" aria-hidden="true"></div>

                    {/* Metadata Stamp */}
                    <div className="mb-4 pt-2 flex flex-wrap items-center justify-between gap-2 border-b border-amber-200 pb-2 text-xs text-amber-900">
                      <div className="flex items-center gap-1.5 font-semibold">
                        <Brain className="w-4 h-4 text-amber-700" aria-hidden="true" />
                        <span>UNFILTERED HUMAN THOUGHT STREAM</span>
                      </div>
                      <span className="font-mono text-[11px] bg-amber-100 px-2 py-0.5 rounded border border-amber-300">
                        {post.rawNoteDate}
                      </span>
                    </div>

                    <p className="text-xs italic text-amber-900 mb-3 bg-amber-100/80 p-2 rounded border-l-4 border-amber-500">
                      Origin Context: {post.rawNoteContext}
                    </p>

                    {/* Raw Text Body with Monospace / Typewriter Vibe */}
                    <div className="font-mono text-xs sm:text-sm text-stone-900 whitespace-pre-line leading-relaxed">
                      {post.rawContent}
                    </div>

                    {/* Watermark badge */}
                    <div className="mt-4 pt-3 border-t border-amber-200/80 flex items-center justify-between text-[11px] text-amber-900/80">
                      <span className="font-serif italic">Original Human Thinking</span>
                      <button
                        type="button"
                        onClick={() => handleToggle('polished')}
                        className="text-amber-900 font-bold hover:underline flex items-center gap-1"
                      >
                        <ArrowLeft className="w-3 h-3" aria-hidden="true" /> Back to Polished Post
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Engagement Reaction Counter */}
              <div className="px-4 py-2 border-t border-stone-100 flex items-center justify-between text-xs text-stone-500">
                <div className="flex items-center gap-1.5">
                  <div className="flex -space-x-1" aria-hidden="true">
                    <span className="w-4 h-4 rounded-full bg-blue-600 flex items-center justify-center text-[9px] text-white">👍</span>
                    <span className="w-4 h-4 rounded-full bg-red-500 flex items-center justify-center text-[9px] text-white">❤️</span>
                    <span className="w-4 h-4 rounded-full bg-amber-500 flex items-center justify-center text-[9px] text-white">💡</span>
                  </div>
                  <span>{likes}</span>
                </div>
                <div>
                  <span>24 comments • 9 reposts</span>
                </div>
              </div>

              {/* LinkedIn Interaction Bar */}
              <div className="px-1 sm:px-2 py-1 border-t border-stone-100 grid grid-cols-4 gap-1 text-[11px] sm:text-xs font-semibold text-stone-600">
                <button
                  type="button"
                  onClick={handleLike}
                  className={`py-2.5 sm:py-3 flex items-center justify-center gap-1 sm:gap-1.5 rounded-lg hover:bg-stone-100 transition ${
                    hasLiked ? 'text-linkedin-blue font-bold' : ''
                  }`}
                >
                  <ThumbsUp className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Like</span>
                </button>
                <button type="button" className="py-2.5 sm:py-3 flex items-center justify-center gap-1 sm:gap-1.5 rounded-lg hover:bg-stone-100 transition">
                  <MessageSquare className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Comment</span>
                </button>
                <button type="button" className="py-2.5 sm:py-3 flex items-center justify-center gap-1 sm:gap-1.5 rounded-lg hover:bg-stone-100 transition">
                  <Repeat2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Repost</span>
                </button>
                <button type="button" className="py-2.5 sm:py-3 flex items-center justify-center gap-1 sm:gap-1.5 rounded-lg hover:bg-stone-100 transition">
                  <Send className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Send</span>
                </button>
              </div>

            </div>
          )}

          {/* ======================================================================= */}
          {/* 2. X (TWITTER) FEED SIMULATION */}
          {/* ======================================================================= */}
          {platform === 'x' && (
            <div className="bg-black text-white rounded-2xl border border-slate-800 shadow-2xl p-4 sm:p-5 font-sans">
              
              {/* Tweet Header */}
              <div className="flex items-start gap-3">
                <img
                  src={post.authorAvatar}
                  alt={post.authorName}
                  className="w-10 h-10 rounded-full object-cover"
                  onError={(e) => {
                    (e.target as HTMLImageElement).src = `https://ui-avatars.com/api/?name=${encodeURIComponent(post.authorName)}&background=1d9bf0&color=fff`;
                  }}
                />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1 flex-wrap">
                    <span className="font-bold text-sm text-white hover:underline cursor-pointer">
                      {post.authorName}
                    </span>
                    <span className="w-3.5 h-3.5 rounded-full bg-blue-500 flex items-center justify-center text-[9px] text-white">✓</span>
                    <span className="text-xs text-slate-500 font-mono">{post.authorHandle}</span>
                    <span className="text-xs text-slate-500">· 2h</span>
                  </div>

                  {/* Toggle Banner inside Tweet */}
                  <div className="mt-2 mb-3 inline-flex items-center gap-2 p-1 bg-stone-900 border border-stone-800 rounded-lg">
                    <span className="text-[11px] text-slate-400 font-medium pl-1">Toggle Layer:</span>
                    <button
                      onClick={() => handleToggle('polished')}
                      className={`px-2 py-0.5 rounded text-[11px] font-semibold transition ${
                        toggleState === 'polished'
                          ? 'bg-blue-500 text-white'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      ✨ Polished
                    </button>
                    <button
                      onClick={() => handleToggle('raw')}
                      className={`px-2 py-0.5 rounded text-[11px] font-semibold transition ${
                        toggleState === 'raw'
                          ? 'bg-amber-500 text-slate-950 font-bold'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      🧠 Raw Thinking
                    </button>
                  </div>

                  {/* Tweet Content */}
                  {toggleState === 'polished' ? (
                    <div className="text-sm sm:text-[15px] leading-relaxed whitespace-pre-line text-slate-100">
                      {post.polishedContent}
                    </div>
                  ) : (
                    <div className="p-3.5 bg-amber-950/30 border border-amber-500/40 rounded-xl my-2">
                      <div className="flex items-center justify-between text-[11px] text-amber-400 mb-2 font-mono">
                        <span>ORIGINAL BRAIN DUMP</span>
                        <span>{post.rawNoteDate}</span>
                      </div>
                      <p className="text-xs text-amber-200/80 italic mb-2">
                        {post.rawNoteContext}
                      </p>
                      <div className="font-mono text-xs sm:text-sm text-amber-100 whitespace-pre-line leading-relaxed">
                        {post.rawContent}
                      </div>
                    </div>
                  )}

                  {/* X Action Bar */}
                  <div className="mt-4 pt-3 border-t border-slate-800/80 flex items-center justify-between text-xs text-slate-500 max-w-md">
                    <button className="flex items-center gap-1.5 hover:text-blue-400 transition">
                      <MessageSquare className="w-4 h-4" />
                      <span>38</span>
                    </button>
                    <button className="flex items-center gap-1.5 hover:text-emerald-400 transition">
                      <Repeat2 className="w-4 h-4" />
                      <span>19</span>
                    </button>
                    <button
                      onClick={handleLike}
                      className={`flex items-center gap-1.5 hover:text-pink-500 transition ${
                        hasLiked ? 'text-pink-500 font-bold' : ''
                      }`}
                    >
                      <Heart className="w-4 h-4" fill={hasLiked ? 'currentColor' : 'none'} />
                      <span>{likes}</span>
                    </button>
                    <button className="flex items-center gap-1.5 hover:text-blue-400 transition">
                      <BarChart2 className="w-4 h-4" />
                      <span>14.2K</span>
                    </button>
                    <button className="flex items-center gap-1.5 hover:text-blue-400 transition">
                      <Bookmark className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>

            </div>
          )}

          {/* ======================================================================= */}
          {/* 3. STANDALONE SMART EMBED / MICRO-PAGE SIMULATION */}
          {/* ======================================================================= */}
          {platform === 'embed' && (
            <div className="bg-white rounded-2xl border border-stone-200 shadow-lg overflow-hidden font-sans">
              {/* Embed Browser Chrome Bar */}
              <div className="px-4 py-2.5 bg-[#EAE4D7] border-b border-stone-200 flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <div className="w-2.5 h-2.5 rounded-full bg-red-500/80" aria-hidden="true"></div>
                  <div className="w-2.5 h-2.5 rounded-full bg-amber-400/80" aria-hidden="true"></div>
                  <div className="w-2.5 h-2.5 rounded-full bg-emerald-500/80" aria-hidden="true"></div>
                  <span className="ml-2 text-[11px] font-mono text-stone-600">
                    original-thinking/v/{post.id}
                  </span>
                </div>
                <div className="flex items-center gap-1 text-[10px] text-teal-800 font-semibold">
                  <ShieldCheck className="w-3.5 h-3.5 text-teal-700" aria-hidden="true" />
                  <span>Verified Dual-Layer</span>
                </div>
              </div>

              {/* Embed Content */}
              <div className="p-4 sm:p-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4 pb-3 border-b border-stone-100">
                  <div className="flex items-center gap-3 min-w-0">
                    <img
                      src={post.authorAvatar || `https://ui-avatars.com/api/?name=${encodeURIComponent(post.authorName || 'User')}&background=0f766e&color=fff`}
                      alt={post.authorName}
                      className="w-10 h-10 rounded-full object-cover ring-2 ring-teal-600/25 shrink-0"
                      onError={(e) => {
                        (e.target as HTMLImageElement).src = `https://ui-avatars.com/api/?name=${encodeURIComponent(post.authorName || 'User')}&background=0f766e&color=fff`;
                      }}
                    />
                    <div className="min-w-0">
                      <h4 className="font-bold text-sm text-stone-900 truncate">{post.authorName}</h4>
                      <p className="text-xs text-stone-500 truncate">{post.authorHandle}</p>
                    </div>
                  </div>

                  {/* The Physical-Style Toggle Switch */}
                  <div className="grid grid-cols-2 sm:inline-flex items-center gap-1 bg-[#F4F1EA] p-1 rounded-xl border border-stone-200 w-full sm:w-auto">
                    <button
                      type="button"
                      onClick={() => handleToggle('polished')}
                      className={`px-3 py-1 rounded-lg text-xs font-semibold transition ${
                        toggleState === 'polished'
                          ? 'bg-teal-700 text-white shadow-sm'
                          : 'text-stone-600 hover:text-stone-900'
                      }`}
                    >
                      Polished
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggle('raw')}
                      className={`px-3 py-1 rounded-lg text-xs font-semibold transition ${
                        toggleState === 'raw'
                          ? 'bg-amber-500 text-stone-950 font-bold shadow-sm'
                          : 'text-stone-600 hover:text-stone-900'
                      }`}
                    >
                      Raw Mind
                    </button>
                  </div>
                </div>

                {/* Body */}
                <div className="min-h-[220px]">
                  {toggleState === 'polished' ? (
                    <div className="text-sm leading-relaxed text-stone-800 whitespace-pre-line space-y-3">
                      <p>{post.polishedContent}</p>
                    </div>
                  ) : (
                    <div className="bg-[#fffdf7] border border-amber-200 rounded-xl p-4 text-xs font-mono text-stone-800 whitespace-pre-line leading-relaxed">
                      <div className="text-[11px] text-amber-900 font-bold mb-2">
                        RAW THOUGHT DRAFT ({post.rawNoteDate})
                      </div>
                      <p className="text-amber-800 italic mb-3">Context: {post.rawNoteContext}</p>
                      {post.rawContent}
                    </div>
                  )}
                </div>

                {/* Embed Footer */}
                <div className="mt-5 pt-3 border-t border-stone-100 flex items-center justify-between text-xs text-stone-500">
                  <span>Powered by Original Thinking</span>
                  <span className="text-teal-700 font-semibold hover:underline cursor-pointer">
                    Embed on your site ➔
                  </span>
                </div>
              </div>
            </div>
          )}

        </div>
      </div>
    </div>
  );
};
