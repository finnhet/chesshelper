import { Chess } from 'chess.js';
import { bestMove } from './engine';

export const MIN_ELO = 400, MAX_ELO = 3000;

/** Move for a bot of the given Elo. Stockfish's limiter bottoms out at 1320, so
 *  below that we add random blunders. ponytail: linear blunder rate, tune by feel. */
export async function pickMove(fen: string, elo: number): Promise<string> {
  if (elo < 1320 && Math.random() < ((1320 - elo) / 1000) * 0.7) {
    const moves = new Chess(fen).moves({ verbose: true });
    const m = moves[Math.floor(Math.random() * moves.length)];
    return m.from + m.to + (m.promotion ?? '');
  }
  return bestMove(fen, elo, 150 + Math.min(elo, 2500) / 8);
}
