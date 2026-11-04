/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  BrainCircuit,
  Sparkles,
  ChevronRight,
  ChevronLeft,
  RotateCcw,
  Volume2,
  Check,
  Award,
  AlertCircle,
  Lightbulb,
} from 'lucide-react';
import { Chessboard } from '../chessboard/Chessboard';
import { useChessboard } from '../../context/ChessboardContext';
import coachAlexei from '../../assets/images/coach_alexei_portrait_1793688050691.jpg';
import coachSofia from '../../assets/images/coach_sofia_portrait_1793688050477.jpg';

export interface CoachPersona {
  id: string;
  name: string;
  title: string;
  avatar: string;
  focus: string;
  philosophy: string;
}

export const COACH_PERSONAS: CoachPersona[] = [
  {
    id: 'alexei',
    name: 'Grandmaster Alexei',
    title: 'Positional Strategist & Endgame Specialist',
    avatar: coachAlexei,
    focus: 'Structural Harmony, Pawn Chains & Lucena Bridges',
    philosophy:
      'Chess is won in the quiet prophylactic preparation long before the tactical fireworks erupt.',
  },
  {
    id: 'sofia',
    name: 'Master Sofia',
    title: 'Tactical Calculator & Attack Specialist',
    avatar: coachSofia,
    focus: 'Dynamic Sacrifices, King Hunts & Calculation Speed',
    philosophy:
      'Initiative and active piece play trump raw material. Force weaknesses and punish hesitation.',
  },
];

interface MoveStep {
  ply: number;
  moveNumber: number;
  notation: string;
  side: 'w' | 'b';
  evalScore: string;
  evalPercent: number; // 0 to 100 for evaluation bar
  quality: 'best' | 'excellent' | 'good' | 'inaccuracy' | 'blunder' | 'brilliant';
  commentary: string;
  keyTacticalIdea: string;
}

const SAMPLE_MOVES: MoveStep[] = [
  {
    ply: 1,
    moveNumber: 1,
    notation: 'e4',
    side: 'w',
    evalScore: '+0.2',
    evalPercent: 52,
    quality: 'best',
    commentary: 'The King’s Pawn opening. Staked central control and opens diagonals for Queen and light-squared Bishop.',
    keyTacticalIdea: 'Central Occupation & Rapid Piece Mobility',
  },
  {
    ply: 2,
    moveNumber: 1,
    notation: 'e5',
    side: 'b',
    evalScore: '+0.2',
    evalPercent: 52,
    quality: 'best',
    commentary: 'Open Game symmetry. Black contests the d4 square directly.',
    keyTacticalIdea: 'Equal Central Tension',
  },
  {
    ply: 3,
    moveNumber: 2,
    notation: 'Nf3',
    side: 'w',
    evalScore: '+0.3',
    evalPercent: 53,
    quality: 'best',
    commentary: 'Developing with tempo against Black’s unprotected e5 pawn.',
    keyTacticalIdea: 'Natural Development + Direct Pressure',
  },
  {
    ply: 4,
    moveNumber: 2,
    notation: 'Nc6',
    side: 'b',
    evalScore: '+0.3',
    evalPercent: 53,
    quality: 'best',
    commentary: 'Natural piece development defending e5 while eyeing the d4 square.',
    keyTacticalIdea: 'Optimal Minor Piece Placement',
  },
  {
    ply: 5,
    moveNumber: 3,
    notation: 'Bc4',
    side: 'w',
    evalScore: '+0.4',
    evalPercent: 54,
    quality: 'excellent',
    commentary: 'The Italian Game (Giuoco Piano). Targeting the sensitive f7 square, which is defended solely by Black’s King.',
    keyTacticalIdea: 'Early Kingside Focal Vulnerability',
  },
  {
    ply: 6,
    moveNumber: 3,
    notation: 'Bc5',
    side: 'b',
    evalScore: '+0.4',
    evalPercent: 54,
    quality: 'best',
    commentary: 'Developing actively and preventing d4 without White preparing c3 first.',
    keyTacticalIdea: 'Diagonal Equality & Counter-Pressure',
  },
  {
    ply: 7,
    moveNumber: 4,
    notation: 'c3',
    side: 'w',
    evalScore: '+0.5',
    evalPercent: 55,
    quality: 'excellent',
    commentary: 'White sets up the big center with d4! Notice how this pawn move supports the eventual d2-d4 pawn lever.',
    keyTacticalIdea: 'Classical Broad Pawn Center Construction',
  },
  {
    ply: 8,
    moveNumber: 4,
    notation: 'Nf6',
    side: 'b',
    evalScore: '+0.5',
    evalPercent: 55,
    quality: 'best',
    commentary: 'Black counter-attacks White’s e4 pawn before White can execute d4 undisturbed.',
    keyTacticalIdea: 'Counter-Intuitive Center Strike',
  },
  {
    ply: 9,
    moveNumber: 5,
    notation: 'd4',
    side: 'w',
    evalScore: '+0.6',
    evalPercent: 56,
    quality: 'best',
    commentary: 'The mainline collision. White pushes forward with maximum energy in the center.',
    keyTacticalIdea: 'Central Break & Space Advantage',
  },
];

export const AICoachView: React.FC = () => {
  const { preferences } = useChessboard();
  const [selectedPersona, setSelectedPersona] = useState<CoachPersona>(COACH_PERSONAS[0]);
  const [currentMoveIdx, setCurrentMoveIdx] = useState<number>(4); // Move 3. Bc4

  const currentMove = SAMPLE_MOVES[currentMoveIdx];

  const handleNext = () => {
    if (currentMoveIdx < SAMPLE_MOVES.length - 1) {
      setCurrentMoveIdx((prev) => prev + 1);
    }
  };

  const handlePrev = () => {
    if (currentMoveIdx > 0) {
      setCurrentMoveIdx((prev) => prev - 1);
    }
  };

  const getQualityBadgeColor = (q: MoveStep['quality']) => {
    switch (q) {
      case 'brilliant':
        return 'text-cyan-400 bg-cyan-950/60 border-cyan-800';
      case 'best':
        return 'text-emerald-400 bg-emerald-950/60 border-emerald-800';
      case 'excellent':
        return 'text-blue-400 bg-blue-950/60 border-blue-800';
      case 'inaccuracy':
        return 'text-amber-400 bg-amber-950/60 border-amber-800';
      case 'blunder':
        return 'text-rose-400 bg-rose-950/60 border-rose-800';
      default:
        return 'text-slate-400 bg-slate-900 border-slate-800';
    }
  };

  return (
    <div className="py-6 space-y-8">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-[var(--accent)] font-mono">
            Interactive Analysis Studio
          </span>
          <h1 className="text-2xl sm:text-3xl font-bold text-[var(--text-primary)]">
            AI Grandmaster Coach
          </h1>
        </div>

        {/* Coach Persona Selector */}
        <div className="flex items-center gap-2 bg-[var(--bg-card)] p-1 rounded-xl border border-[var(--border-subtle)]">
          {COACH_PERSONAS.map((p) => {
            const isSelected = selectedPersona.id === p.id;
            return (
              <button
                key={p.id}
                onClick={() => setSelectedPersona(p)}
                className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                  isSelected
                    ? 'bg-[var(--accent)] text-[var(--accent-contrast)] shadow-sm'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                <div className="w-5 h-5 rounded-full overflow-hidden shrink-0 border border-black/30">
                  <img
                    src={p.avatar}
                    alt={p.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
                <span>{p.name.split(' ')[1]}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Split: Interactive Board + Move Inspector & Coach Voice */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Column: Board + Move Navigation Bar */}
        <div className="lg:col-span-6 xl:col-span-6 space-y-4">
          <div className="p-6 rounded-2xl bg-[var(--bg-card)] border border-[var(--border-subtle)] shadow-xl flex flex-col items-center">
            {/* Live Board rendering */}
            <Chessboard
              preferences={preferences}
              presetKey="italian"
              className="w-full"
            />

            {/* Move Nav Controller */}
            <div className="w-full max-w-[480px] mt-5 pt-4 border-t border-[var(--border-subtle)] flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setCurrentMoveIdx(0)}
                  disabled={currentMoveIdx === 0}
                  className="px-2.5 py-1 text-xs rounded-lg border border-[var(--border-subtle)] hover:border-[var(--border-strong)] text-[var(--text-muted)] hover:text-[var(--text-primary)] disabled:opacity-30 disabled:pointer-events-none cursor-pointer"
                >
                  Start
                </button>
                <button
                  onClick={handlePrev}
                  disabled={currentMoveIdx === 0}
                  className="p-1.5 text-xs rounded-lg border border-[var(--border-subtle)] hover:border-[var(--border-strong)] text-[var(--text-primary)] disabled:opacity-30 disabled:pointer-events-none cursor-pointer"
                  aria-label="Previous move"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
              </div>

              <div className="text-center">
                <span className="text-xs font-mono font-bold text-[var(--accent)]">
                  Move {currentMove.moveNumber}. {currentMove.notation}
                </span>
                <span className="text-[10px] text-[var(--text-muted)] block font-mono">
                  Ply {currentMove.ply} / {SAMPLE_MOVES.length}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={handleNext}
                  disabled={currentMoveIdx === SAMPLE_MOVES.length - 1}
                  className="p-1.5 text-xs rounded-lg border border-[var(--border-subtle)] hover:border-[var(--border-strong)] text-[var(--text-primary)] disabled:opacity-30 disabled:pointer-events-none cursor-pointer"
                  aria-label="Next move"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setCurrentMoveIdx(SAMPLE_MOVES.length - 1)}
                  disabled={currentMoveIdx === SAMPLE_MOVES.length - 1}
                  className="px-2.5 py-1 text-xs rounded-lg border border-[var(--border-subtle)] hover:border-[var(--border-strong)] text-[var(--text-muted)] hover:text-[var(--text-primary)] disabled:opacity-30 disabled:pointer-events-none cursor-pointer"
                >
                  End
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Coach Commentary & Deep Tactical Evaluation */}
        <div className="lg:col-span-6 xl:col-span-6 space-y-6">
          {/* Active Coach Identity Banner */}
          <div className="p-5 rounded-2xl bg-[var(--bg-card)] border border-[var(--border-subtle)] flex items-center gap-4">
            <div className="w-14 h-14 rounded-xl overflow-hidden shrink-0 border border-[var(--border-subtle)] shadow-sm">
              <img
                src={selectedPersona.avatar}
                alt={selectedPersona.name}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold text-[var(--text-primary)]">
                  {selectedPersona.name}
                </span>
                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[var(--accent)]/15 text-[var(--accent)]">
                  ACTIVE COACH
                </span>
              </div>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                {selectedPersona.title}
              </p>
              <p className="text-[11px] text-[var(--text-secondary)] italic mt-1">
                "{selectedPersona.philosophy}"
              </p>
            </div>
          </div>

          {/* Move Evaluation & Commentary Card */}
          <div className="p-6 rounded-2xl bg-[var(--bg-card)] border border-[var(--border-subtle)] space-y-5">
            <div className="flex items-center justify-between pb-4 border-b border-[var(--border-subtle)]">
              <div>
                <span className="text-xs text-[var(--text-muted)]">Inspected Move</span>
                <div className="flex items-center gap-2 mt-0.5">
                  <span className="text-xl font-bold font-mono text-[var(--text-primary)]">
                    {currentMove.moveNumber}. {currentMove.notation}
                  </span>
                  <span
                    className={`text-[10px] font-mono uppercase px-2 py-0.5 rounded border ${getQualityBadgeColor(
                      currentMove.quality
                    )}`}
                  >
                    {currentMove.quality}
                  </span>
                </div>
              </div>

              {/* Evaluation score bar */}
              <div className="text-right">
                <span className="text-xs text-[var(--text-muted)]">Engine Evaluation</span>
                <span className="text-lg font-mono font-bold text-[var(--accent)] block">
                  {currentMove.evalScore}
                </span>
              </div>
            </div>

            {/* Coach Voice Commentary */}
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-[var(--accent)] font-mono uppercase">
                <BrainCircuit className="w-4 h-4" />
                <span>Coach Guidance</span>
              </div>

              <p className="text-sm text-[var(--text-primary)] leading-relaxed bg-[var(--bg-surface)] p-4 rounded-xl border border-[var(--border-subtle)]">
                {currentMove.commentary}
              </p>
            </div>

            {/* Strategic Tactical Takeaway */}
            <div className="p-4 rounded-xl bg-[var(--accent)]/10 border border-[var(--accent)]/30 flex items-start gap-3">
              <Lightbulb className="w-5 h-5 text-[var(--accent)] shrink-0 mt-0.5" />
              <div>
                <span className="text-xs font-semibold text-[var(--accent)] block">
                  Key Strategic Idea
                </span>
                <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                  {currentMove.keyTacticalIdea}
                </p>
              </div>
            </div>

            {/* Interactive Move List Pill Strip */}
            <div>
              <span className="text-xs font-semibold text-[var(--text-muted)] block mb-2">
                Move Sequence
              </span>
              <div className="flex flex-wrap gap-1.5 p-2 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)]">
                {SAMPLE_MOVES.map((move, idx) => {
                  const isCurrent = currentMoveIdx === idx;
                  return (
                    <button
                      key={idx}
                      onClick={() => setCurrentMoveIdx(idx)}
                      className={`px-2.5 py-1 text-xs font-mono rounded-md transition-colors cursor-pointer ${
                        isCurrent
                          ? 'bg-[var(--accent)] text-[var(--accent-contrast)] font-bold shadow-sm'
                          : 'text-[var(--text-secondary)] hover:bg-[var(--bg-card)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      {move.moveNumber}. {move.notation}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
