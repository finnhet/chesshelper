import { Chess } from 'chess.js';
import { Chessground } from 'chessground';
import type { Key } from 'chessground/types';
import * as store from '../store';
import { clamp, update } from '../elo';
import type { Screen } from './game';

type Puzzle = [id: string, fen: string, moves: string, rating: number, themes: string];
const THEMES = ['mateIn1', 'mateIn2', 'mateIn3', 'fork', 'pin', 'skewer', 'hangingPiece', 'discoveredAttack',
  'backRankMate', 'sacrifice', 'deflection', 'endgame', 'opening', 'middlegame'];

const cache = new Map<number, Promise<Puzzle[]>>();
const bucket = (b: number) => {
  if (b < 400 || b > 2600) return Promise.resolve([] as Puzzle[]);
  if (!cache.has(b)) cache.set(b, fetch(`puzzles/${b}.json`).then((r) => r.json()));
  return cache.get(b)!;
};

async function pick(theme: string): Promise<Puzzle> {
  const s = store.get(), r = s.puzzleRating;
  const b = clamp(Math.floor(r / 200) * 200, 400, 2600);
  const pool = (await Promise.all([b - 200, b, b + 200].map(bucket))).flat();
  const fresh = pool.filter((p) => !s.seen.includes(p[0]) && (!theme || p[4].split(' ').includes(theme)));
  const near = fresh.filter((p) => Math.abs(p[3] - r) <= 200);
  const from = near.length ? near : fresh.length ? fresh : pool;
  return from[Math.floor(Math.random() * from.length)];
}

export const puzzles: Screen = (el) => {
  let alive = true, theme = '';
  el.innerHTML = `<h2>Puzzles <small id="pr"></small></h2>
    <label>Theme <select id="th"><option value="">Any</option>${THEMES.map((t) => `<option>${t}</option>`).join('')}</select></label>
    <div class="board"></div><p class="status"></p>
    <div class="row"><button id="hint">Hint</button><button id="next" class="primary">Next</button></div>`;
  const $ = (s: string) => el.querySelector(s) as HTMLElement;
  const cg = Chessground($('.board'), {});
  const showRating = () => ($('#pr').textContent = `· ${store.get().puzzleRating}`);
  showRating();

  let chess: Chess, p: Puzzle, moves: string[], i: number, failed: boolean, done: boolean;

  const dests = () => {
    const d = new Map<Key, Key[]>();
    for (const m of chess.moves({ verbose: true })) d.set(m.from, [...(d.get(m.from) ?? []), m.to]);
    return d;
  };
  const sync = (last?: [Key, Key], interactive = true) => {
    const color = chess.turn() === 'w' ? 'white' : 'black';
    cg.set({ fen: chess.fen(), turnColor: color, check: chess.isCheck(), lastMove: last, drawable: { autoShapes: [] },
      movable: { free: false, color: interactive && !done ? color : undefined, dests: interactive && !done ? dests() : new Map() } });
  };
  const play = (uci: string) => {
    const m = chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
    return [m.from, m.to] as [Key, Key];
  };
  const record = (solved: boolean) => {
    store.update((s) => {
      s.puzzleRating = update(s.puzzleRating, p[3], solved ? 1 : 0, 24);
      s.history.push({ t: Date.now(), kind: 'puzzle', rating: s.puzzleRating });
      s.seen.push(p[0]);
      if (solved) { s.solved++; s.streak++; s.best = Math.max(s.best, s.streak); } else { s.failed++; s.streak = 0; }
    });
    showRating();
  };

  async function load() {
    $('.status').textContent = 'Loading…';
    p = await pick(theme);
    if (!alive) return;
    chess = new Chess(p[1]);
    moves = p[2].split(' ');
    i = 1; failed = false; done = false;
    cg.set({ orientation: chess.turn() === 'w' ? 'black' : 'white' }); // opponent moves first; we play the other side
    sync(undefined, false);
    $('.status').textContent = '';
    setTimeout(() => {
      if (!alive) return;
      const last = play(moves[0]);
      cg.set({ orientation: chess.turn() === 'w' ? 'white' : 'black' });
      sync(last);
      $('.status').textContent = `Your move — find the best move for ${chess.turn() === 'w' ? 'White' : 'Black'}`;
    }, 500);
  }

  cg.set({
    movable: {
      events: {
        after: (from, to) => {
          const want = moves[i];
          const promo = want.length === 5 && want.slice(0, 4) === from + to ? want[4] : 'q';
          const mv = chess.move({ from, to, promotion: promo });
          const ok = mv.lan === want || chess.isCheckmate();
          if (!ok) {
            chess.undo();
            if (!failed) { failed = true; record(false); }
            $('.status').textContent = 'Not the best move — try again, or tap Hint';
            sync();
            return;
          }
          i++;
          sync([from, to], false);
          if (i >= moves.length || chess.isCheckmate()) {
            done = true;
            if (!failed) record(true);
            $('.status').textContent = `${failed ? 'Solved (with mistakes)' : 'Solved!'}  Themes: ${p[4]}`;
            sync([from, to]);
            return;
          }
          setTimeout(() => {
            if (!alive) return;
            const last = play(moves[i++]);
            sync(last);
          }, 400);
        },
      },
    },
  });
  $('#next').onclick = () => { if (!done && !failed) record(false); load(); };
  $('#hint').onclick = () => {
    if (done) return;
    if (!failed) { failed = true; record(false); }
    cg.setAutoShapes([{ orig: moves[i].slice(0, 2) as Key, brush: 'green' }]);
  };
  $('#th').onchange = (e) => { theme = (e.target as HTMLSelectElement).value; load(); };
  load();
  return () => { alive = false; cg.destroy(); };
};
