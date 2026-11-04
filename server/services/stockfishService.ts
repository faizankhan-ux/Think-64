/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { spawn, ChildProcess } from 'child_process';
import { Chess } from 'chess.js';
import path from 'path';

export interface EnginePVLine {
  rank: number;
  score: number | null; // Centipawns normalized to White perspective (+ White advantage, - Black advantage)
  mate: number | null;  // Mate in N plies (positive = White wins, negative = Black wins)
  relativeScore: number | null; // From side-to-move perspective
  relativeMate: number | null;
  bestMove: {
    uci: string;
    san: string;
    from: string;
    to: string;
    promotion?: string;
  };
  pvUci: string[];
  pvSan: string[];
  depth: number;
  nodes: number;
  nps: number;
  timeMs: number;
}

export interface EngineEvaluationResult {
  fen: string;
  depth: number;
  nodes: number;
  timeMs: number;
  score: number | null; // White perspective (+ White, - Black)
  mate: number | null;  // White perspective (+ White mates, - Black mates)
  winProbability: number; // 0 to 100% White win chance
  bestMove: {
    uci: string;
    san: string;
    from: string;
    to: string;
    promotion?: string;
  };
  pv: string[]; // SAN moves
  pvUci: string[];
  lines: EnginePVLine[];
}

export interface MoveAnalysis {
  moveIndex: number;
  moveNumber: number;
  turn: 'w' | 'b';
  san: string;
  uci: string;
  fenBefore: string;
  fenAfter: string;
  evalBefore: { score: number | null; mate: number | null };
  evalAfter: { score: number | null; mate: number | null };
  centipawnLoss: number;
  classification: 'Best' | 'Excellent' | 'Good' | 'Inaccuracy' | 'Mistake' | 'Blunder' | 'Book';
  bestMove: { uci: string; san: string };
  comment?: string;
}

export interface GameAnalysisResult {
  success: boolean;
  totalMoves: number;
  moves: MoveAnalysis[];
  summary: {
    whiteAccuracy: number;
    blackAccuracy: number;
    whiteAvgCentipawnLoss: number;
    blackAvgCentipawnLoss: number;
    counts: {
      white: { best: number; excellent: number; good: number; inaccuracy: number; mistake: number; blunder: number; book: number };
      black: { best: number; excellent: number; good: number; inaccuracy: number; mistake: number; blunder: number; book: number };
    };
    criticalMoments: Array<{
      moveIndex: number;
      moveNumber: number;
      turn: 'w' | 'b';
      san: string;
      classification: string;
      description: string;
      evalChange: number;
    }>;
  };
}

interface QueuedTask<T> {
  execute: () => Promise<T>;
  resolve: (value: T) => void;
  reject: (reason: any) => void;
}

class StockfishService {
  private engineProcess: ChildProcess | null = null;
  private isReady = false;
  private initPromise: Promise<void> | null = null;
  private queue: QueuedTask<any>[] = [];
  private isProcessingQueue = false;
  private currentListener: ((line: string) => void) | null = null;
  private buffer = '';

  constructor() {
    this.initPromise = this.initEngine();
  }

  private async initEngine(): Promise<void> {
    try {
      // Find stockfish executable path via the npm stockfish package
      const findEngine = (await import('stockfish/scripts/findEngine.js' as any)).default || (await import('stockfish/scripts/findEngine.js' as any));
      const enginePath = typeof findEngine === 'function' ? findEngine() : path.resolve(process.cwd(), 'node_modules/stockfish/bin/stockfish-19.js');

      console.log('[StockfishService] Launching Stockfish engine from:', enginePath);
      this.engineProcess = spawn(process.execPath, [enginePath], {
        stdio: ['pipe', 'pipe', 'inherit'],
      });

      this.engineProcess.stdout?.on('data', (data: Buffer) => {
        this.buffer += data.toString();
        const lines = this.buffer.split('\n');
        this.buffer = lines.pop() || '';

        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed) continue;
          if (this.currentListener) {
            this.currentListener(trimmed);
          }
        }
      });

      this.engineProcess.on('error', (err) => {
        console.error('[StockfishService] Process error:', err);
        this.isReady = false;
      });

      this.engineProcess.on('exit', (code, signal) => {
        console.warn(`[StockfishService] Process exited with code ${code}, signal ${signal}`);
        this.isReady = false;
        this.engineProcess = null;
      });

      // Handshake UCI
      await this.sendCommandAndWait('uci', 'uciok', 10000);
      await this.sendCommand('setoption name Threads value 2');
      await this.sendCommand('setoption name Hash value 32');
      await this.sendCommandAndWait('isready', 'readyok', 5000);

      this.isReady = true;
      console.log('[StockfishService] Stockfish UCI engine ready for evaluation.');
    } catch (err) {
      console.error('[StockfishService] Failed to initialize engine:', err);
      this.isReady = false;
      throw err;
    }
  }

  private async ensureReady(): Promise<void> {
    if (this.initPromise) {
      await this.initPromise;
    }
    if (!this.engineProcess || !this.isReady) {
      this.initPromise = this.initEngine();
      await this.initPromise;
    }
  }

  private sendCommand(command: string): void {
    if (!this.engineProcess?.stdin?.writable) {
      throw new Error('Stockfish process is not writable.');
    }
    this.engineProcess.stdin.write(`${command}\n`);
  }

  private sendCommandAndWait(command: string, expectedReply: string, timeoutMs = 8000): Promise<void> {
    return new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => {
        this.currentListener = null;
        reject(new Error(`Timeout waiting for reply '${expectedReply}' to command '${command}'`));
      }, timeoutMs);

      this.currentListener = (line: string) => {
        if (line.includes(expectedReply)) {
          clearTimeout(timer);
          this.currentListener = null;
          resolve();
        }
      };

      this.sendCommand(command);
    });
  }

  /**
   * Enqueue task to prevent interleaved UCI communication.
   */
  private runExclusive<T>(task: () => Promise<T>): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      this.queue.push({
        execute: task,
        resolve,
        reject,
      });
      this.processQueue();
    });
  }

  private async processQueue() {
    if (this.isProcessingQueue) return;
    this.isProcessingQueue = true;

    while (this.queue.length > 0) {
      const task = this.queue.shift();
      if (!task) break;

      try {
        await this.ensureReady();
        const result = await task.execute();
        task.resolve(result);
      } catch (err) {
        task.reject(err);
      }
    }

    this.isProcessingQueue = false;
  }

  /**
   * Analyze position with FEN, depth, and multiPV.
   */
  public async analyzePosition(
    fen: string,
    depth: number = 15,
    multiPV: number = 1
  ): Promise<EngineEvaluationResult> {
    const clampedDepth = Math.max(1, Math.min(depth, 30));
    const clampedPV = Math.max(1, Math.min(multiPV, 5));

    // Determine turn from FEN to normalize to White's perspective
    const chess = new Chess(fen);
    const turn = chess.turn(); // 'w' | 'b'

    return this.runExclusive(async () => {
      return new Promise<EngineEvaluationResult>((resolve, reject) => {
        const linesMap = new Map<number, EnginePVLine>();
        let overallDepth = 0;
        let overallNodes = 0;
        let overallTime = 0;

        const timeoutTimer = setTimeout(() => {
          this.sendCommand('stop');
          this.currentListener = null;
          reject(new Error(`Analysis timed out at depth ${clampedDepth}`));
        }, 30000);

        this.currentListener = (line: string) => {
          // Parse info lines
          if (line.startsWith('info ') && line.includes('score ')) {
            const parsed = this.parseUciInfoLine(line, fen, turn);
            if (parsed) {
              linesMap.set(parsed.rank, parsed);
              overallDepth = Math.max(overallDepth, parsed.depth);
              overallNodes = Math.max(overallNodes, parsed.nodes);
              overallTime = Math.max(overallTime, parsed.timeMs);
            }
          }

          // Best move signals finish
          if (line.startsWith('bestmove ')) {
            clearTimeout(timeoutTimer);
            this.currentListener = null;

            const parts = line.split(' ');
            const bestUci = parts[1];

            const sortedLines = Array.from(linesMap.values()).sort((a, b) => a.rank - b.rank);
            const primaryLine = sortedLines[0] || null;

            const bestMoveData = primaryLine
              ? primaryLine.bestMove
              : this.formatMove(fen, bestUci);

            const score = primaryLine ? primaryLine.score : 0;
            const mate = primaryLine ? primaryLine.mate : null;

            // Winning probability formula: standard Sigmoid over centipawns
            const winProb = this.calculateWinProbability(score, mate);

            resolve({
              fen,
              depth: overallDepth || clampedDepth,
              nodes: overallNodes,
              timeMs: overallTime,
              score,
              mate,
              winProbability: winProb,
              bestMove: bestMoveData,
              pv: primaryLine ? primaryLine.pvSan : (bestMoveData ? [bestMoveData.san] : []),
              pvUci: primaryLine ? primaryLine.pvUci : (bestUci ? [bestUci] : []),
              lines: sortedLines.length > 0 ? sortedLines : [
                {
                  rank: 1,
                  score,
                  mate,
                  relativeScore: primaryLine?.relativeScore ?? 0,
                  relativeMate: primaryLine?.relativeMate ?? null,
                  bestMove: bestMoveData,
                  pvUci: [bestUci],
                  pvSan: [bestMoveData.san],
                  depth: clampedDepth,
                  nodes: overallNodes,
                  nps: 0,
                  timeMs: overallTime,
                },
              ],
            });
          }
        };

        // Send UCI command sequence
        this.sendCommand('stop');
        this.sendCommand(`setoption name MultiPV value ${clampedPV}`);
        this.sendCommand(`position fen ${fen}`);
        this.sendCommand(`go depth ${clampedDepth}`);
      });
    });
  }

  /**
   * Get best move with optional skill level & movetime.
   */
  public async getBestMove(
    fen: string,
    skillLevel: number = 20,
    timeMs: number = 1000,
    depth?: number
  ) {
    const clampedSkill = Math.max(0, Math.min(skillLevel, 20));
    const clampedTime = Math.max(100, Math.min(timeMs, 10000));
    const chess = new Chess(fen);
    const turn = chess.turn();

    return this.runExclusive(async () => {
      return new Promise<any>((resolve, reject) => {
        let bestUci = '';
        let lastScore: number | null = 0;
        let lastMate: number | null = null;
        let lastPvSan: string[] = [];

        const timeout = setTimeout(() => {
          this.sendCommand('stop');
          this.currentListener = null;
          reject(new Error('Engine timed out getting best move'));
        }, clampedTime + 5000);

        this.currentListener = (line: string) => {
          if (line.startsWith('info ') && line.includes('score ')) {
            const parsed = this.parseUciInfoLine(line, fen, turn);
            if (parsed && parsed.rank === 1) {
              lastScore = parsed.score;
              lastMate = parsed.mate;
              lastPvSan = parsed.pvSan;
            }
          }

          if (line.startsWith('bestmove ')) {
            clearTimeout(timeout);
            this.currentListener = null;

            const parts = line.split(' ');
            bestUci = parts[1];

            const moveDetails = this.formatMove(fen, bestUci);
            resolve({
              success: true,
              bestMove: moveDetails,
              evaluation: {
                score: lastScore,
                mate: lastMate,
              },
              pv: lastPvSan.length > 0 ? lastPvSan : [moveDetails.san],
            });
          }
        };

        this.sendCommand('stop');
        this.sendCommand(`setoption name Skill Level value ${clampedSkill}`);
        this.sendCommand('setoption name MultiPV value 1');
        this.sendCommand(`position fen ${fen}`);

        if (depth) {
          this.sendCommand(`go depth ${Math.min(depth, 30)}`);
        } else {
          this.sendCommand(`go movetime ${clampedTime}`);
        }
      });
    });
  }

  /**
   * Full move-by-move game analysis.
   */
  public async analyzeGame(pgn: string, depth: number = 12): Promise<GameAnalysisResult> {
    const game = new Chess();
    try {
      game.loadPgn(pgn);
    } catch (err: any) {
      throw new Error(`Invalid PGN provided: ${err.message}`);
    }

    const historyMoves = game.history({ verbose: true });
    if (historyMoves.length === 0) {
      throw new Error('PGN contains no moves.');
    }

    // Step through each position, evaluate before move and after move
    const replay = new Chess();
    const moveAnalyses: MoveAnalysis[] = [];

    let whiteLossTotal = 0;
    let blackLossTotal = 0;
    let whiteMovesCount = 0;
    let blackMovesCount = 0;

    const counts = {
      white: { best: 0, excellent: 0, good: 0, inaccuracy: 0, mistake: 0, blunder: 0, book: 0 },
      black: { best: 0, excellent: 0, good: 0, inaccuracy: 0, mistake: 0, blunder: 0, book: 0 },
    };

    const criticalMoments: GameAnalysisResult['summary']['criticalMoments'] = [];

    // Analyze initial starting position
    let prevEval = await this.analyzePosition(replay.fen(), Math.min(depth, 14), 1);

    for (let i = 0; i < historyMoves.length; i++) {
      const m = historyMoves[i];
      const fenBefore = replay.fen();
      const turn = m.color as 'w' | 'b';
      const moveNumber = Math.floor(i / 2) + 1;

      // Execute move
      replay.move(m);
      const fenAfter = replay.fen();

      // Analyze position after move
      const currEval = await this.analyzePosition(fenAfter, Math.min(depth, 14), 1);

      // Centipawn calculation from White's perspective
      const evalBeforeScore = this.normalizeEvalToCp(prevEval.score, prevEval.mate);
      const evalAfterScore = this.normalizeEvalToCp(currEval.score, currEval.mate);

      // Check if move was the engine's recommended best move or ends the game with win
      const wasEngineBest = prevEval.bestMove.san === m.san || prevEval.bestMove.uci === `${m.from}${m.to}${m.promotion || ''}`;

      // Centipawn loss is how much the player degraded their own position
      let cpLoss = 0;
      if (wasEngineBest || replay.isGameOver()) {
        cpLoss = 0;
      } else if (turn === 'w') {
        cpLoss = Math.max(0, evalBeforeScore - evalAfterScore);
      } else {
        cpLoss = Math.max(0, evalAfterScore - evalBeforeScore);
      }

      if (turn === 'w') {
        whiteLossTotal += cpLoss;
        whiteMovesCount++;
      } else {
        blackLossTotal += cpLoss;
        blackMovesCount++;
      }

      // Classification
      let classification: MoveAnalysis['classification'] = 'Good';
      const isEarlyBook = i < 8;

      if (wasEngineBest || cpLoss <= 10) {
        classification = isEarlyBook && cpLoss <= 10 ? 'Book' : 'Best';
      } else if (cpLoss <= 30) {
        classification = 'Excellent';
      } else if (cpLoss <= 70) {
        classification = 'Good';
      } else if (cpLoss <= 150) {
        classification = 'Inaccuracy';
      } else if (cpLoss <= 300) {
        classification = 'Mistake';
      } else {
        classification = 'Blunder';
      }

      // Count metrics
      const playerCounts = turn === 'w' ? counts.white : counts.black;
      if (classification === 'Book') playerCounts.book++;
      else if (classification === 'Best') playerCounts.best++;
      else if (classification === 'Excellent') playerCounts.excellent++;
      else if (classification === 'Good') playerCounts.good++;
      else if (classification === 'Inaccuracy') playerCounts.inaccuracy++;
      else if (classification === 'Mistake') playerCounts.mistake++;
      else if (classification === 'Blunder') playerCounts.blunder++;

      // Critical moment detection
      if (cpLoss >= 180 || classification === 'Blunder' || (prevEval.mate && !currEval.mate)) {
        criticalMoments.push({
          moveIndex: i,
          moveNumber,
          turn,
          san: m.san,
          classification,
          description: `${turn === 'w' ? 'White' : 'Black'} played ${m.san}. Best was ${prevEval.bestMove.san} (${cpLoss > 0 ? `-${(cpLoss/100).toFixed(1)} pawns` : 'missed win'}).`,
          evalChange: turn === 'w' ? -(cpLoss / 100) : (cpLoss / 100),
        });
      }

      moveAnalyses.push({
        moveIndex: i,
        moveNumber,
        turn,
        san: m.san,
        uci: `${m.from}${m.to}${m.promotion || ''}`,
        fenBefore,
        fenAfter,
        evalBefore: { score: prevEval.score, mate: prevEval.mate },
        evalAfter: { score: currEval.score, mate: currEval.mate },
        centipawnLoss: cpLoss,
        classification,
        bestMove: { uci: prevEval.bestMove.uci, san: prevEval.bestMove.san },
        comment: classification === 'Blunder' ? `Blunder! Best was ${prevEval.bestMove.san}` : undefined,
      });

      prevEval = currEval;
    }

    const whiteAvgCp = whiteMovesCount > 0 ? Math.round(whiteLossTotal / whiteMovesCount) : 0;
    const blackAvgCp = blackMovesCount > 0 ? Math.round(blackLossTotal / blackMovesCount) : 0;

    // Standard Chess.com style accuracy formula: 100 * exp(-0.004 * ACPL)
    const whiteAccuracy = Math.max(10, Math.min(100, Math.round(100 * Math.exp(-0.0035 * whiteAvgCp))));
    const blackAccuracy = Math.max(10, Math.min(100, Math.round(100 * Math.exp(-0.0035 * blackAvgCp))));

    return {
      success: true,
      totalMoves: historyMoves.length,
      moves: moveAnalyses,
      summary: {
        whiteAccuracy,
        blackAccuracy,
        whiteAvgCentipawnLoss: whiteAvgCp,
        blackAvgCentipawnLoss: blackAvgCp,
        counts,
        criticalMoments: criticalMoments.slice(0, 6),
      },
    };
  }

  /**
   * Helper: Parses a UCI info string into an EnginePVLine.
   */
  private parseUciInfoLine(line: string, fen: string, sideToMove: 'w' | 'b'): EnginePVLine | null {
    const tokens = line.split(' ');
    let rank = 1;
    let depth = 0;
    let nodes = 0;
    let nps = 0;
    let timeMs = 0;
    let relativeScore: number | null = null;
    let relativeMate: number | null = null;
    const pvMoves: string[] = [];

    for (let i = 0; i < tokens.length; i++) {
      const token = tokens[i];
      if (token === 'multipv' && i + 1 < tokens.length) {
        rank = parseInt(tokens[i + 1], 10);
      } else if (token === 'depth' && i + 1 < tokens.length) {
        depth = parseInt(tokens[i + 1], 10);
      } else if (token === 'nodes' && i + 1 < tokens.length) {
        nodes = parseInt(tokens[i + 1], 10);
      } else if (token === 'nps' && i + 1 < tokens.length) {
        nps = parseInt(tokens[i + 1], 10);
      } else if (token === 'time' && i + 1 < tokens.length) {
        timeMs = parseInt(tokens[i + 1], 10);
      } else if (token === 'score') {
        const type = tokens[i + 1];
        const val = parseInt(tokens[i + 2], 10);
        if (type === 'cp') {
          relativeScore = val;
        } else if (type === 'mate') {
          relativeMate = val;
        }
      } else if (token === 'pv') {
        for (let j = i + 1; j < tokens.length; j++) {
          pvMoves.push(tokens[j]);
        }
        break;
      }
    }

    if (pvMoves.length === 0) return null;

    // Normalize to White's perspective (+ White advantage, - Black advantage)
    const normalizedScore = relativeScore !== null
      ? (sideToMove === 'w' ? relativeScore : -relativeScore)
      : null;

    const normalizedMate = relativeMate !== null
      ? (sideToMove === 'w' ? relativeMate : -relativeMate)
      : null;

    const bestUci = pvMoves[0];
    const bestMoveData = this.formatMove(fen, bestUci);
    const pvSan = this.convertPvToSan(fen, pvMoves);

    return {
      rank,
      score: normalizedScore,
      mate: normalizedMate,
      relativeScore,
      relativeMate,
      bestMove: bestMoveData,
      pvUci: pvMoves,
      pvSan,
      depth,
      nodes,
      nps,
      timeMs,
    };
  }

  /**
   * Helper: Convert UCI move to formatted object with SAN notation.
   */
  private formatMove(fen: string, uci: string) {
    if (!uci || uci.length < 4) {
      return { uci: '', san: '', from: '', to: '' };
    }
    const from = uci.slice(0, 2);
    const to = uci.slice(2, 4);
    const promotion = uci.length > 4 ? uci[4] : undefined;

    try {
      const c = new Chess(fen);
      const res = c.move({ from, to, promotion });
      return {
        uci,
        san: res ? res.san : uci,
        from,
        to,
        promotion,
      };
    } catch {
      return { uci, san: uci, from, to, promotion };
    }
  }

  /**
   * Helper: Convert array of UCI moves in PV to SAN string array.
   */
  private convertPvToSan(initialFen: string, pvUci: string[]): string[] {
    const sanList: string[] = [];
    try {
      const tempGame = new Chess(initialFen);
      for (const m of pvUci) {
        const from = m.slice(0, 2);
        const to = m.slice(2, 4);
        const promotion = m.length > 4 ? m[4] : undefined;
        const res = tempGame.move({ from, to, promotion });
        if (res) {
          sanList.push(res.san);
        } else {
          sanList.push(m);
          break;
        }
      }
    } catch {
      return pvUci;
    }
    return sanList;
  }

  /**
   * Calculates winning probability (0-100%) from White perspective.
   */
  private calculateWinProbability(score: number | null, mate: number | null): number {
    if (mate !== null) {
      return mate > 0 ? 100 : 0;
    }
    if (score === null) return 50;
    // Sigmoid formula: 1 / (1 + 10^(-score / 400))
    const prob = 1 / (1 + Math.pow(10, -score / 400));
    return Math.round(prob * 1000) / 10;
  }

  /**
   * Normalizes score or mate to numerical centipawn value for delta comparisons.
   */
  private normalizeEvalToCp(score: number | null, mate: number | null): number {
    if (mate !== null) {
      return mate > 0 ? 30000 - mate * 100 : -30000 - mate * 100;
    }
    return score ?? 0;
  }

  /**
   * Graceful cleanup.
   */
  public destroy(): void {
    if (this.engineProcess) {
      try {
        this.engineProcess.stdin?.write('quit\n');
        this.engineProcess.kill('SIGTERM');
      } catch {
        // ignore
      }
      this.engineProcess = null;
    }
  }
}

export const stockfishService = new StockfishService();

process.on('SIGTERM', () => stockfishService.destroy());
process.on('SIGINT', () => stockfishService.destroy());
