import { Chess } from 'chess.js';
import { Chessground } from 'chessground';
import type { Key } from 'chessground/types';
import * as store from '../store';
import { clamp, update } from '../elo';
import type { Screen } from './game';
import { askPromotion } from '../ui';

type Puzzle = [id: string, fen: string, moves: string, rating: number, themes: string];
const THEMES = ['mateIn1', 'mateIn2', 'mateIn3', 'fork', 'pin', 'skewer', 'hangingPiece', 'discoveredAttack',
  'backRankMate', 'promotion', 'sacrifice', 'deflection', 'endgame', 'opening', 'middlegame'];

const cache = new Map<number, Promise<Puzzle[]>>();
const bucket = (b: number) => {
  if (b < 400 || b > 2600) return Promise.resolve([] as Puzzle[]);
  if (!cache.has(b)) cache.set(b, fetch(`puzzles/${b}.json`).then((r) => r.json()));
  return cache.get(b)!;
};

/** A fresh puzzle near the player's puzzle rating (which placement seeds from their Elo). */
async function pick(theme: string): Promise<Puzzle> {
  const s = store.get(), r = s.puzzleRating;
  const b = clamp(Math.floor(r / 200) * 200, 400, 2600);
  const pool = (await Promise.all([b - 200, b, b + 200].map(bucket))).flat();
  const fresh = pool.filter((p) => !s.seen.includes(p[0]) && (!theme || p[4].split(' ').includes(theme)));
  const near = fresh.filter((p) => Math.abs(p[3] - r) <= 150);
  const from = near.length ? near : fresh.length ? fresh : pool;
  return from[Math.floor(Math.random() * from.length)];
}

export const puzzles: Screen = (el) => {
  if (store.get().rating === null) {
    el.innerHTML = `<h1>Puzzles</h1><div class="card hero"><h3>Find your level first</h3>
      <p>Puzzles are matched to your Elo. Play one adaptive game so I know where to start.</p>
      <a class="btn primary" href="#/game?mode=placement&color=random">Start placement game</a></div>`;
    return;
  }
  let alive = true, theme = '';
  el.innerHTML = `<div class="head"><h1>Puzzles</h1><span class="chip" id="pr"></span></div>
    <div class="card warn" id="recal" hidden><h3>Rough patch?</h3>
      <p>You missed 3 of your last 5 puzzles. Your level may have shifted, so let's re-check it with a rating game.</p>
      <div class="row"><a class="btn primary" href="#/game?mode=placement&color=random">Rating game</a>
      <button id="keep">Keep going</button></div></div>
    <div id="stage">
      <div class="gamebar"><div class="dots" id="dots"></div>
        <select id="th"><option value="">Any theme</option>${THEMES.map((t) => `<option>${t}</option>`).join('')}</select></div>
      <div class="board"></div>
      <div class="banner info" id="msg"></div>
      <div class="chips" id="themes"></div>
      <div class="row"><button id="hint">Hint</button><button id="next" class="primary">Skip</button></div>
    </div>`;
  const $ = (s: string) => el.querySelector(s) as HTMLElement;
  const cg = Chessground($('.board'), {});
  const say = (t: string, kind = 'info') => { $('#msg').textContent = t; $('#msg').className = `banner ${kind}`; };
  const showRating = (delta = 0) => {
    $('#pr').textContent = `${store.get().puzzleRating}${delta ? ` (${delta > 0 ? '+' : '−'}${Math.abs(delta)})` : ''}`;
    const r = store.get().recent;
    $('#dots').innerHTML = Array.from({ length: 5 }, (_, i) => {
      const v = r[r.length - 5 + i];
      return `<i class="${v === undefined ? '' : v ? 'ok' : 'bad'}"></i>`;
    }).join('');
  };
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
    const old = store.get().puzzleRating;
    store.update((s) => {
      s.puzzleRating = update(s.puzzleRating, p[3], solved ? 1 : 0, 24);
      s.history.push({ t: Date.now(), kind: 'puzzle', rating: s.puzzleRating });
      s.seen.push(p[0]);
      s.recent = [...s.recent, solved].slice(-5);
      if (solved) { s.solved++; s.streak++; s.best = Math.max(s.best, s.streak); } else { s.failed++; s.streak = 0; }
    });
    showRating(store.get().puzzleRating - old);
  };

  async function load() {
    if (store.struggling()) {
      $('#recal').hidden = false; $('#stage').hidden = true;
      return;
    }
    $('#recal').hidden = true; $('#stage').hidden = false;
    say('Loading…'); $('#themes').innerHTML = '';
    $('#next').textContent = 'Skip';
    p = await pick(theme);
    if (!alive) return;
    chess = new Chess(p[1]);
    moves = p[2].split(' ');
    i = 1; failed = false; done = false;
    cg.set({ orientation: chess.turn() === 'w' ? 'black' : 'white' }); // opponent moves first
    sync(undefined, false);
    setTimeout(() => {
      if (!alive) return;
      const last = play(moves[0]);
      cg.set({ orientation: chess.turn() === 'w' ? 'white' : 'black' });
      sync(last);
      say(`${chess.turn() === 'w' ? 'White' : 'Black'} to move — find the best move`);
    }, 500);
  }

  cg.set({
    movable: {
      events: {
        after: async (from, to) => {
          const want = moves[i];
          const cand = chess.moves({ verbose: true }).find((m) => m.from === from && m.to === to);
          const promo = cand?.promotion ? await askPromotion(chess.turn()) : undefined;
          const mv = chess.move({ from, to, promotion: promo });
          if (!(mv.lan === want || chess.isCheckmate())) {
            chess.undo();
            if (!failed) { failed = true; record(false); }
            say('Not the best move — try again or tap Hint', 'bad');
            sync();
            return;
          }
          i++;
          sync([from, to], false);
          if (i >= moves.length || chess.isCheckmate()) {
            done = true;
            if (!failed) record(true);
            say(failed ? 'Solved (after a miss)' : 'Solved!', failed ? 'info' : 'ok');
            $('#themes').innerHTML = p[4].split(' ').map((t) => `<span>${t}</span>`).join('');
            $('#next').textContent = 'Next puzzle';
            sync([from, to]);
            return;
          }
          say('Good move!', 'ok');
          setTimeout(() => {
            if (!alive) return;
            sync(play(moves[i++]));
            say('Keep going', 'info');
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
  $('#keep').onclick = () => { store.update((s) => { s.recent = []; }); showRating(); load(); };
  $('#th').onchange = (e) => { theme = (e.target as HTMLSelectElement).value; load(); };
  load();
  return () => { alive = false; cg.destroy(); };
};
