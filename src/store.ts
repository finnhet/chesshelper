const KEY = 'chesshelper.v1';
export type HistoryItem = { t: number; kind: 'placement' | 'game' | 'puzzle'; rating: number };
export type State = {
  rating: number | null; // game Elo, null until placement game is done
  puzzleRating: number;
  history: HistoryItem[];
  solved: number;
  failed: number;
  streak: number;
  best: number;
  seen: string[]; // solved/failed puzzle ids
  recent: boolean[]; // last 5 puzzle results (true = solved first try)
};
const fresh = (): State => ({ rating: null, puzzleRating: 1200, history: [], solved: 0, failed: 0, streak: 0, best: 0, seen: [], recent: [] });

let state: State = { ...fresh(), ...JSON.parse(localStorage.getItem(KEY) ?? '{}') };

export const get = () => state;
export function update(fn: (s: State) => void) {
  fn(state);
  localStorage.setItem(KEY, JSON.stringify(state));
}
export function reset() {
  state = fresh();
  localStorage.setItem(KEY, JSON.stringify(state));
}

/** 3 misses in the last 5 puzzles: time to re-check the player's level. */
export const struggling = () => state.recent.filter((ok) => !ok).length >= 3;
