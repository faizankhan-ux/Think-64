/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  TrendingUp,
  BrainCircuit,
  Award,
  Zap,
  CheckCircle2,
  Circle,
  Play,
  RotateCw,
  Clock,
  Sparkles,
  ChevronRight,
  ShieldAlert,
} from 'lucide-react';
import { AnimatedCounter } from '../common/AnimatedCounter';
import { DashboardSkeleton } from '../common/LoadingSkeletons';
import { LiquidMetalButton } from '../ui/liquid-metal-button';
import coachAlexei from '../../assets/images/coach_alexei_portrait_1793688050691.jpg';

interface DashboardViewProps {
  onReviewGame: (gameId: string) => void;
  onOpenCoachHub: () => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  onReviewGame,
  onOpenCoachHub,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const [isLoading, setIsLoading] = useState(false);
  const [trainingTasks, setTrainingTasks] = useState([
    { id: '1', title: 'Tactical Puzzle Blitz (1800+ rating set)', done: true, time: '10 min' },
    { id: '2', title: 'Lucena Bridge Endgame Technique Drill', done: false, time: '15 min' },
    { id: '3', title: 'Play 1 Rapid game testing Giuoco Piano sideline', done: false, time: '20 min' },
    { id: '4', title: 'Review 2 critical blunder positions from yesterday', done: true, time: '8 min' },
  ]);

  const toggleTask = (id: string) => {
    setTrainingTasks((prev) =>
      prev.map((t) => (t.id === id ? { ...t, done: !t.done } : t))
    );
  };

  const simulateRefresh = () => {
    setIsLoading(true);
    setTimeout(() => {
      setIsLoading(false);
    }, 1200);
  };

  const cardVariants = {
    hidden: { opacity: 0, y: prefersReducedMotion ? 0 : 16 },
    visible: {
      opacity: 1,
      y: 0,
      transition: { duration: 0.45, ease: [0.16, 1, 0.3, 1] as const },
    },
  };

  if (isLoading) {
    return (
      <div className="py-6 space-y-6">
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-2xl font-bold text-[var(--text-primary)]">Player Performance</h1>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">Fetching latest match telemetries...</p>
          </div>
        </div>
        <DashboardSkeleton />
      </div>
    );
  }

  return (
    <div className="py-6 space-y-8">
      {/* Top Header & Simulation Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-[var(--accent)] font-mono">
            Season 4 · Rapid & Classical
          </span>
          <h1 className="text-2xl sm:text-3xl font-bold text-[var(--text-primary)]">
            Personal Performance Hub
          </h1>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={simulateRefresh}
            className="flex items-center gap-2 px-3 py-1.5 text-xs font-medium rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] hover:bg-[var(--bg-card-hover)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
            title="Demonstrate smooth skeleton loading"
          >
            <RotateCw className="w-3.5 h-3.5" />
            <span>Simulate Loading State</span>
          </button>
        </div>
      </div>

      {/* 4 Stat Cards with Animated Counters */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Rapid Rating', value: 1842, change: '+24 Elo', icon: Award, accentColor: 'text-amber-400' },
          { label: 'Overall Accuracy', value: 89.4, decimals: 1, suffix: '%', change: '+3.2%', icon: TrendingUp, accentColor: 'text-emerald-400' },
          { label: 'Games Analyzed', value: 147, change: '12 this week', icon: BrainCircuit, accentColor: 'text-cyan-400' },
          { label: 'Win Rate (White / Black)', value: 64.2, decimals: 1, suffix: '%', change: '58 Wins / 22 Draws', icon: Zap, accentColor: 'text-purple-400' },
        ].map((stat, i) => {
          const Icon = stat.icon;
          return (
            <motion.div
              key={i}
              variants={cardVariants}
              initial="hidden"
              animate="visible"
              transition={{ delay: i * 0.08 }}
              whileHover={{ y: -2 }}
              className="p-5 rounded-2xl bg-[var(--bg-card)] border border-[var(--border-subtle)] shadow-sm hover:border-[var(--border-strong)] transition-all"
            >
              <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
                <span>{stat.label}</span>
                <Icon className={`w-4 h-4 ${stat.accentColor}`} />
              </div>

              <div className="text-2xl sm:text-3xl font-bold text-[var(--text-primary)] mt-2 mb-1">
                <AnimatedCounter
                  value={stat.value}
                  decimals={stat.decimals || 0}
                  suffix={stat.suffix || ''}
                />
              </div>

              <span className="text-[11px] text-[var(--accent)] font-medium">
                {stat.change}
              </span>
            </motion.div>
          );
        })}
      </div>

      {/* Coach Insight Spotlight Card */}
      <motion.div
        variants={cardVariants}
        initial="hidden"
        animate="visible"
        transition={{ delay: 0.32 }}
        className="relative rounded-2xl overflow-hidden border border-[var(--border-subtle)] bg-[var(--bg-card)] p-6 sm:p-7 shadow-lg"
      >
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-5">
          <div className="relative w-16 h-16 sm:w-20 sm:h-20 rounded-2xl overflow-hidden shrink-0 border-2 border-[var(--accent)] shadow-md">
            <img
              src={coachAlexei}
              alt="Grandmaster Alexei"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover object-top"
            />
          </div>

          <div className="flex-1 space-y-1.5">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-[var(--accent)] uppercase font-mono">
                Coach Alexei · Strategic Evaluation
              </span>
              <span className="text-[11px] text-[var(--text-muted)]">Today at 10:14 AM</span>
            </div>
            <h3 className="text-base sm:text-lg font-bold text-[var(--text-primary)]">
              "You are breaking the center prematurely in the Giuoco Piano."
            </h3>
            <p className="text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed">
              In 4 of your last 6 Italian games, playing c3 and d4 prior to castling exposed your king to an early e-file pin. Prioritize kingside safety and rook placement before initiating central tension.
            </p>
          </div>

          <div className="shrink-0 pt-2 sm:pt-0">
            <LiquidMetalButton
              label="Review Session"
              onClick={onOpenCoachHub}
              icon={<ChevronRight className="w-3.5 h-3.5 text-emerald-400" />}
            />
          </div>
        </div>
      </motion.div>

      {/* Two Column Grid: Training Tasks & Recent Matches */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Daily Training Checklist */}
        <motion.div
          variants={cardVariants}
          initial="hidden"
          animate="visible"
          transition={{ delay: 0.4 }}
          className="lg:col-span-5 p-6 rounded-2xl bg-[var(--bg-card)] border border-[var(--border-subtle)] space-y-4"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-[var(--text-primary)]">
              Daily Training Agenda
            </h3>
            <span className="text-xs font-mono text-[var(--text-muted)]">
              {trainingTasks.filter((t) => t.done).length} / {trainingTasks.length} Completed
            </span>
          </div>

          <div className="space-y-2.5 pt-1">
            {trainingTasks.map((task) => (
              <div
                key={task.id}
                onClick={() => toggleTask(task.id)}
                className={`p-3 rounded-xl border transition-all flex items-center justify-between gap-3 cursor-pointer ${
                  task.done
                    ? 'border-[var(--border-subtle)] bg-[var(--bg-secondary)]/50 text-[var(--text-muted)]'
                    : 'border-[var(--border-subtle)] hover:border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)]'
                }`}
              >
                <div className="flex items-center gap-3">
                  {task.done ? (
                    <CheckCircle2 className="w-4 h-4 text-[var(--accent)] shrink-0" />
                  ) : (
                    <Circle className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
                  )}
                  <span
                    className={`text-xs ${
                      task.done ? 'line-through text-[var(--text-muted)]' : 'font-medium'
                    }`}
                  >
                    {task.title}
                  </span>
                </div>

                <div className="flex items-center gap-1 text-[10px] font-mono text-[var(--text-muted)] shrink-0">
                  <Clock className="w-3 h-3" />
                  <span>{task.time}</span>
                </div>
              </div>
            ))}
          </div>
        </motion.div>

        {/* Right Column: Recent Analyzed Games */}
        <motion.div
          variants={cardVariants}
          initial="hidden"
          animate="visible"
          transition={{ delay: 0.48 }}
          className="lg:col-span-7 p-6 rounded-2xl bg-[var(--bg-card)] border border-[var(--border-subtle)] space-y-4"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-[var(--text-primary)]">
              Recently Analyzed Games
            </h3>
            <span className="text-xs text-[var(--accent)] hover:underline cursor-pointer">
              View History
            </span>
          </div>

          <div className="space-y-3">
            {[
              {
                id: 'game-1',
                opponent: 'CandidateMaster_V',
                rating: '1860 Elo',
                variant: 'Rapid (10+0)',
                result: 'Won by Resignation',
                accuracy: '94.2%',
                highlights: '1 Brilliant Move · 0 Blunders',
                isWin: true,
              },
              {
                id: 'game-2',
                opponent: 'TacticalSofia_Bot',
                rating: '1920 Elo',
                variant: 'Blitz (3+2)',
                result: 'Draw by Repetition',
                accuracy: '88.6%',
                highlights: 'Solid Endgame technique',
                isWin: null,
              },
              {
                id: 'game-3',
                opponent: 'Stockfish_Level7',
                rating: '2000 Elo',
                variant: 'Classical (15+10)',
                result: 'Lost on Time',
                accuracy: '76.8%',
                highlights: '2 Blunders on move 24 & 31',
                isWin: false,
              },
            ].map((game) => (
              <div
                key={game.id}
                onClick={() => onReviewGame(game.id)}
                className="p-3.5 rounded-xl border border-[var(--border-subtle)] hover:border-[var(--accent)] bg-[var(--bg-surface)] hover:bg-[var(--bg-card-hover)] transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 cursor-pointer group"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-[var(--text-primary)]">
                      vs. {game.opponent}
                    </span>
                    <span className="text-[10px] font-mono text-[var(--text-muted)]">
                      ({game.rating})
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-[11px] text-[var(--text-secondary)] mt-0.5">
                    <span>{game.variant}</span>
                    <span aria-hidden="true">·</span>
                    <span
                      className={`font-semibold ${
                        game.isWin === true
                          ? 'text-emerald-400'
                          : game.isWin === false
                          ? 'text-rose-400'
                          : 'text-amber-400'
                      }`}
                    >
                      {game.result}
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-4 text-xs">
                  <div className="text-right">
                    <span className="font-mono font-bold text-[var(--text-primary)] block">
                      {game.accuracy}
                    </span>
                    <span className="text-[10px] text-[var(--text-muted)]">
                      {game.highlights}
                    </span>
                  </div>
                  <ChevronRight className="w-4 h-4 text-[var(--text-muted)] group-hover:text-[var(--accent)] transition-colors" />
                </div>
              </div>
            ))}
          </div>
        </motion.div>
      </div>
    </div>
  );
};
