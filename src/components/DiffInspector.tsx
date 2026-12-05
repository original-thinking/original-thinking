import React from 'react';
import { ShieldCheck, Sparkles, Brain, CheckCircle, AlertTriangle, ArrowRight } from 'lucide-react';
import { PostData, DiffMetric } from '../types';

interface DiffInspectorProps {
  post: PostData;
  metrics: DiffMetric;
}

export const DiffInspector: React.FC<DiffInspectorProps> = ({ post, metrics }) => {
  return (
    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-6 shadow-xl space-y-5 sm:space-y-6">
      
      {/* Metrics Banner */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
        
        {/* Score Card */}
        <div className="p-3.5 sm:p-4 rounded-xl bg-slate-950 border border-slate-800 flex items-center gap-3">
          <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-amber-500 to-amber-600 flex items-center justify-center text-slate-950 font-bold text-lg shadow-md shadow-amber-500/20 shrink-0">
            {metrics.authenticityScore}%
          </div>
          <div className="min-w-0">
            <p className="text-xs font-semibold text-white">Authenticity Score</p>
            <p className="text-[11px] text-slate-400">Human vs AI ratio</p>
          </div>
        </div>

        {/* Word Count Shift */}
        <div className="p-3.5 sm:p-4 rounded-xl bg-slate-950 border border-slate-800 flex items-center gap-3">
          <div className="min-w-[4rem] px-2.5 h-12 rounded-xl bg-slate-800 flex items-center justify-center text-indigo-400 font-bold text-xs sm:text-sm whitespace-nowrap shrink-0">
            {metrics.humanWordCount} ➔ {metrics.polishedWordCount}
          </div>
          <div className="min-w-0">
            <p className="text-xs font-semibold text-white">Word Transformation</p>
            <p className="text-[11px] text-slate-400">
              {metrics.polishedWordCount > metrics.humanWordCount
                ? `Expanded by ${metrics.polishedWordCount - metrics.humanWordCount} words`
                : `Condensed by ${metrics.humanWordCount - metrics.polishedWordCount} words`}
            </p>
          </div>
        </div>

        {/* Cliché Shield */}
        <div className="p-3.5 sm:p-4 rounded-xl bg-slate-950 border border-slate-800 flex items-center gap-3">
          <div className="w-12 h-12 rounded-xl bg-slate-800 flex items-center justify-center text-emerald-400 shrink-0">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-semibold text-white">Trope Guard</p>
            <p className="text-[11px] text-slate-400">
              {metrics.aiFluffFiltered[0] === 'None detected (Clean rewrite)'
                ? 'Zero generic AI clichés'
                : `${metrics.aiFluffFiltered.length} tropes detected`}
            </p>
          </div>
        </div>

      </div>

      {/* Side-by-Side Comparison */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-2">
        
        {/* Left: Raw Human Origin */}
        <div className="p-4 rounded-xl bg-[#fefce8] text-slate-900 border border-amber-300 shadow-sm space-y-3">
          <div className="flex items-center justify-between border-b border-amber-200 pb-2">
            <div className="flex items-center gap-2">
              <Brain className="w-4 h-4 text-amber-700" />
              <span className="text-xs font-bold uppercase tracking-wider text-amber-900">
                Raw Human Thoughts
              </span>
            </div>
            <span className="text-[10px] font-mono bg-amber-200 px-2 py-0.5 rounded text-amber-800 font-semibold">
              UNFILTERED SOURCE
            </span>
          </div>

          <div className="font-mono text-xs whitespace-pre-line leading-relaxed text-slate-800">
            {post.rawContent}
          </div>
        </div>

        {/* Right: AI Polished Takeaway */}
        <div className="p-4 rounded-xl bg-slate-950 text-slate-100 border border-indigo-500/30 shadow-sm space-y-3">
          <div className="flex items-center justify-between border-b border-slate-800 pb-2">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-indigo-400" />
              <span className="text-xs font-bold uppercase tracking-wider text-indigo-300">
                AI Polished Takeaway
              </span>
            </div>
            <span className="text-[10px] font-mono bg-indigo-500/20 text-indigo-300 px-2 py-0.5 rounded font-semibold border border-indigo-500/30">
              DISTILLED INSIGHT
            </span>
          </div>

          <div className="font-sans text-xs sm:text-sm whitespace-pre-line leading-relaxed text-slate-200">
            {post.polishedContent}
          </div>
        </div>

      </div>

    </div>
  );
};
