/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { GameAnalysisResult, MoveAnalysis, MoveClassification } from '../../types/engine';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ReferenceLine,
} from 'recharts';
import {
  X,
  Award,
  AlertTriangle,
  TrendingDown,
  Sparkles,
  ChevronRight,
  Flame,
} from 'lucide-react';

interface GameAnalysisViewProps {
  analysis: GameAnalysisResult;
  onClose: () => void;
  onSelectMove: (moveIndex: number) => void;
  selectedMoveIndex: number | null;
}

const CLASSIFICATION_COLORS: Record<MoveClassification, { bg: string; text: string; border: string }> = {
  Best: { bg: 'bg-emerald-500/15', text: 'text-emerald-400', border: 'border-emerald-500/30' },
  Excellent: { bg: 'bg-teal-500/15', text: 'text-teal-400', border: 'border-teal-500/30' },
  Good: { bg: 'bg-blue-500/15', text: 'text-blue-400', border: 'border-blue-500/30' },
  Inaccuracy: { bg: 'bg-amber-500/15', text: 'text-amber-400', border: 'border-amber-500/30' },
  Mistake: { bg: 'bg-orange-500/15', text: 'text-orange-400', border: 'border-orange-500/30' },
  Blunder: { bg: 'bg-rose-500/15', text: 'text-rose-400', border: 'border-rose-500/30' },
  Book: { bg: 'bg-indigo-500/15', text: 'text-indigo-400', border: 'border-indigo-500/30' },
};

export const GameAnalysisView: React.FC<GameAnalysisViewProps> = ({
  analysis,
  onClose,
  onSelectMove,
  selectedMoveIndex,
}) => {
  const [activeTab, setActiveTab] = useState<'overview' | 'moves' | 'moments'>('overview');

  // Prepare chart data: Evaluation across moves clamped to -8 to +8 pawns
  const chartData = analysis.moves.map((m, idx) => {
    let evalVal = 0;
    if (m.evalAfter.mate !== null) {
      evalVal = m.evalAfter.mate > 0 ? 8 : -8;
    } else if (m.evalAfter.score !== null) {
      evalVal = Math.max(-8, Math.min(8, m.evalAfter.score / 100));
    }
    return {
      index: idx,
      ply: idx + 1,
      moveLabel: `${m.moveNumber}${m.turn === 'w' ? '.' : '...'}${m.san}`,
      turn: m.turn,
      san: m.san,
      eval: evalVal,
      evalDisplay: m.evalAfter.mate !== null
        ? (m.evalAfter.mate > 0 ? `+M${m.evalAfter.mate}` : `-M${Math.abs(m.evalAfter.mate)}`)
        : `${evalVal > 0 ? '+' : ''}${evalVal.toFixed(2)}`,
      classification: m.classification,
      bestSan: m.bestMove.san,
      cpLoss: m.centipawnLoss,
    };
  });

  const { whiteAccuracy, blackAccuracy, whiteAvgCentipawnLoss, blackAvgCentipawnLoss, counts, criticalMoments } =
    analysis.summary;

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
      <div className="w-full max-w-4xl max-h-[92vh] bg-[var(--bg-card)] border border-[var(--border-subtle)] rounded-2xl shadow-2xl flex flex-col overflow-hidden text-[var(--text-primary)]">
        {/* Top Header */}
        <div className="p-4 sm:p-5 border-b border-[var(--border-subtle)] bg-[var(--bg-secondary)]/50 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-bold">Stockfish Game Review</h2>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                  {analysis.totalMoves} Plies
                </span>
              </div>
              <p className="text-xs text-[var(--text-muted)]">
                Move-by-move classification, accuracy rating, and blunder analysis
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-xl text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface)] border border-[var(--border-subtle)] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Navigation */}
        <div className="flex border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4">
          <button
            onClick={() => setActiveTab('overview')}
            className={`py-2.5 px-4 text-xs font-semibold border-b-2 transition-colors cursor-pointer ${
              activeTab === 'overview'
                ? 'border-[var(--accent)] text-[var(--accent)]'
                : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            Overview & Graph
          </button>
          <button
            onClick={() => setActiveTab('moves')}
            className={`py-2.5 px-4 text-xs font-semibold border-b-2 transition-colors cursor-pointer ${
              activeTab === 'moves'
                ? 'border-[var(--accent)] text-[var(--accent)]'
                : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            Move-by-Move ({analysis.moves.length})
          </button>
          <button
            onClick={() => setActiveTab('moments')}
            className={`py-2.5 px-4 text-xs font-semibold border-b-2 transition-colors cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'moments'
                ? 'border-[var(--accent)] text-[var(--accent)]'
                : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Flame className="w-3.5 h-3.5 text-amber-400" />
            <span>Key Moments ({criticalMoments.length})</span>
          </button>
        </div>

        {/* Modal Scrollable Body */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-6 flex-1">
          {/* Accuracy Scorecards (Always visible) */}
          <div className="grid grid-cols-2 gap-4">
            {/* White Player Stats */}
            <div className="p-4 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-slate-100 border border-slate-300" />
                  White Accuracy
                </span>
                <Award className="w-4 h-4 text-emerald-400" />
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-3xl font-extrabold font-mono text-[var(--text-primary)]">
                  {whiteAccuracy}%
                </span>
                <span className="text-xs text-[var(--text-muted)] font-mono">
                  ACPL: {whiteAvgCentipawnLoss}
                </span>
              </div>
            </div>

            {/* Black Player Stats */}
            <div className="p-4 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-neutral-900 border border-neutral-700" />
                  Black Accuracy
                </span>
                <Award className="w-4 h-4 text-indigo-400" />
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-3xl font-extrabold font-mono text-[var(--text-primary)]">
                  {blackAccuracy}%
                </span>
                <span className="text-xs text-[var(--text-muted)] font-mono">
                  ACPL: {blackAvgCentipawnLoss}
                </span>
              </div>
            </div>
          </div>

          {activeTab === 'overview' && (
            <>
              {/* Interactive Recharts Evaluation Graph */}
              <div className="p-4 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
                      Advantage Graph (Pawns)
                    </h3>
                    <p className="text-[11px] text-[var(--text-muted)]">
                      Click any point to inspect that board position
                    </p>
                  </div>
                  <span className="text-[10px] font-mono text-[var(--text-muted)]">
                    + White / - Black
                  </span>
                </div>

                <div className="w-full h-52 sm:h-60 pt-2">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart
                      data={chartData}
                      onClick={(e: any) => {
                        if (e && e.activePayload && e.activePayload.length > 0) {
                          const payload = e.activePayload[0].payload;
                          onSelectMove(payload.index);
                        }
                      }}
                    >
                      <defs>
                        <linearGradient id="evalGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#10b981" stopOpacity={0.4} />
                          <stop offset="95%" stopColor="#6366f1" stopOpacity={0.4} />
                        </linearGradient>
                      </defs>
                      <XAxis
                        dataKey="ply"
                        stroke="var(--text-muted)"
                        tick={{ fontSize: 10 }}
                        tickLine={false}
                      />
                      <YAxis
                        domain={[-6, 6]}
                        stroke="var(--text-muted)"
                        tick={{ fontSize: 10 }}
                        tickLine={false}
                        tickFormatter={(v) => (v > 0 ? `+${v}` : `${v}`)}
                      />
                      <ReferenceLine y={0} stroke="rgba(255,255,255,0.2)" strokeDasharray="3 3" />
                      <Tooltip
                        content={({ active, payload }) => {
                          if (active && payload && payload.length) {
                            const data = payload[0].payload;
                            return (
                              <div className="p-2.5 rounded-lg bg-[var(--bg-card)] border border-[var(--border-subtle)] shadow-xl text-xs space-y-1 font-mono">
                                <div className="font-bold text-[var(--text-primary)]">
                                  {data.moveLabel}
                                </div>
                                <div className="flex items-center gap-2">
                                  <span className="text-[var(--text-muted)]">Eval:</span>
                                  <span className="text-emerald-400 font-bold">
                                    {data.evalDisplay}
                                  </span>
                                </div>
                                <div className="flex items-center gap-2">
                                  <span className="text-[var(--text-muted)]">Class:</span>
                                  <span className="font-sans px-1.5 py-0.2 rounded text-[10px] bg-slate-800 text-slate-200">
                                    {data.classification}
                                  </span>
                                </div>
                                {data.cpLoss > 10 && (
                                  <div className="text-[10px] text-rose-400">
                                    Loss: -{(data.cpLoss / 100).toFixed(1)} pawns
                                  </div>
                                )}
                              </div>
                            );
                          }
                          return null;
                        }}
                      />
                      <Area
                        type="monotone"
                        dataKey="eval"
                        stroke="#10b981"
                        strokeWidth={2}
                        fill="url(#evalGrad)"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Move Classifications Table Breakdown */}
              <div className="p-4 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
                  Classification Breakdown
                </h3>

                <div className="grid grid-cols-2 sm:grid-cols-6 gap-2 text-center text-xs">
                  {(['Best', 'Excellent', 'Good', 'Inaccuracy', 'Mistake', 'Blunder'] as MoveClassification[]).map((cls) => {
                    const styling = CLASSIFICATION_COLORS[cls];
                    const wCount = (counts.white as any)[cls.toLowerCase()] || 0;
                    const bCount = (counts.black as any)[cls.toLowerCase()] || 0;

                    return (
                      <div
                        key={cls}
                        className={`p-2 rounded-xl border ${styling.bg} ${styling.border} flex flex-col items-center gap-1`}
                      >
                        <span className={`text-[10px] font-bold ${styling.text}`}>
                          {cls}
                        </span>
                        <div className="flex items-center gap-2 text-xs font-mono font-bold">
                          <span title="White" className="text-slate-200">
                            {wCount}
                          </span>
                          <span className="opacity-40">/</span>
                          <span title="Black" className="text-slate-400">
                            {bCount}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </>
          )}

          {activeTab === 'moves' && (
            <div className="space-y-2">
              <div className="text-xs text-[var(--text-muted)] mb-2">
                Click any move below to jump to that position on the board.
              </div>
              <div className="divide-y divide-[var(--border-subtle)] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden">
                {analysis.moves.map((m: MoveAnalysis) => {
                  const styling = CLASSIFICATION_COLORS[m.classification];
                  const isSelected = selectedMoveIndex === m.moveIndex;

                  return (
                    <div
                      key={m.moveIndex}
                      onClick={() => onSelectMove(m.moveIndex)}
                      className={`p-3 flex items-center justify-between gap-3 text-xs transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-[var(--accent)]/15 font-semibold'
                          : 'hover:bg-[var(--bg-card-hover)]'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <span className="w-8 font-mono text-[var(--text-muted)]">
                          {m.moveNumber}{m.turn === 'w' ? '.' : '...'}
                        </span>
                        <span className="font-mono font-bold text-sm text-[var(--text-primary)]">
                          {m.san}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${styling.bg} ${styling.text} ${styling.border}`}
                        >
                          {m.classification}
                        </span>
                      </div>

                      <div className="flex items-center gap-3 font-mono text-xs">
                        {m.centipawnLoss > 15 && (
                          <span className="text-[11px] text-rose-400 font-sans">
                            -{(m.centipawnLoss / 100).toFixed(1)}
                          </span>
                        )}
                        <span className="text-[var(--text-muted)]">
                          Best: <span className="text-emerald-400 font-bold">{m.bestMove.san}</span>
                        </span>
                        <ChevronRight className="w-4 h-4 text-[var(--text-muted)]" />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {activeTab === 'moments' && (
            <div className="space-y-3">
              {criticalMoments.length === 0 ? (
                <div className="p-8 text-center text-xs text-[var(--text-muted)]">
                  No major blunders or critical turning points detected. Well played!
                </div>
              ) : (
                criticalMoments.map((moment, idx) => (
                  <div
                    key={idx}
                    onClick={() => onSelectMove(moment.moveIndex)}
                    className="p-3.5 rounded-xl border border-rose-500/30 bg-rose-500/10 hover:bg-rose-500/15 transition-colors cursor-pointer flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-lg bg-rose-500/20 text-rose-400 flex items-center justify-center shrink-0">
                        <AlertTriangle className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-rose-300">
                            Move {moment.moveNumber} ({moment.turn === 'w' ? 'White' : 'Black'}): {moment.san}
                          </span>
                          <span className="text-[10px] font-semibold px-2 py-0.2 rounded bg-rose-900/60 text-rose-200">
                            {moment.classification}
                          </span>
                        </div>
                        <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                          {moment.description}
                        </p>
                      </div>
                    </div>

                    <button className="px-3 py-1.5 rounded-lg bg-[var(--bg-card)] border border-[var(--border-subtle)] text-xs font-semibold hover:border-[var(--accent)] transition-colors shrink-0">
                      Review Position
                    </button>
                  </div>
                ))
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-[var(--border-subtle)] bg-[var(--bg-secondary)]/50 flex items-center justify-between">
          <span className="text-xs text-[var(--text-muted)]">
            Powered by Stockfish 19 UCI Engine
          </span>
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-[var(--accent)] text-white text-xs font-bold shadow-md hover:opacity-90 transition-opacity cursor-pointer"
          >
            Back to Chess Arena
          </button>
        </div>
      </div>
    </div>
  );
};
