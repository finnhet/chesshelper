import { Chess } from 'chess.js';
import { Chessground } from 'chessground';
import type { Api } from 'chessground/api';
import type { Key } from 'chessground/types';
import { pickMove } from '../bots';
import { evaluate } from '../engine';
import * as store from '../store';
import { cpl, nextBotElo, placementElo, update } from '../elo';

export type Screen = (el: HTMLElement, q: URLSearchParams) => void | (() => void);

export const game: Screen = (el, q) => {
  const placement = q.get('mode') === 'placement';
  let elo = +(q.get('elo') ?? 1200);
  const c = q.get('color') ?? 'random';
  const me: 'w' | 'b' = c === 'w' || c === 'b' ? c : Math.random() < 0.5 ? 'w' : 'b';
  const chess = new Chess();
  let alive = true, ended = false;
  let prevEval = 20; // eval for the user, before their next move
  const losses: number[] = [];
  const acpl = () => losses.reduce((a, b) => a + b, 0) / (losses.length || 1);

  el.innerHTML = `<h2>${placement ? 'Placement game' : 'vs Bot'} <small id="lvl"></small></h2>
    <div class="board"></div><p class="status"></p><p class="summary"></p>
    <div class="row"><button id="resign">Resign</button><a class="btn" href="#/">Home</a></div>`;
  const $ = (s: string) => el.querySelector(s) as HTMLElement;
  const status = $('.status');
  const showLvl = () => ($('#lvl').textContent = placement ? '' : `· ${elo}`);
  showLvl();
  const cg: Api = Chessground($('.board'), { orientation: me === 'w' ? 'white' : 'black' });

  const dests = () => {
    const d = new Map<Key, Key[]>();
    for (const m of chess.moves({ verbose: true })) d.set(m.from, [...(d.get(m.from) ?? []), m.to]);
    return d;
  };
  const sync = (last?: [Key, Key]) => {
    const mine = chess.turn() === me && !chess.isGameOver() && !ended;
    cg.set({
      fen: chess.fen(), turnColor: chess.turn() === 'w' ? 'white' : 'black',
      check: chess.isCheck(), lastMove: last,
      movable: { free: false, color: mine ? (me === 'w' ? 'white' : 'black') : undefined, dests: mine ? dests() : new Map() },
    });
    if (!ended) status.textContent = chess.isGameOver() ? '' : mine ? 'Your move' : 'Bot thinking…';
  };

  /** Score from the user's view: 1 win, .5 draw, 0 loss. Records rating and shows summary. */
  function finish(score: number, text: string) {
    if (ended) return;
    ended = true;
    sync();
    status.textContent = text;
    ($('#resign') as HTMLButtonElement).disabled = true;
    const s = store.get();
    let note = losses.length ? `Accuracy: ${Math.round(acpl())} avg centipawn loss. ` : '';
    if (placement && losses.length >= 3) {
      const r = placementElo(acpl(), elo, score);
      store.update((s) => { s.rating = r; s.history.push({ t: Date.now(), kind: 'placement', rating: r }); });
      note += `Your starting rating: ${r}`;
    } else if (placement) {
      note += 'Too short to rate — try the placement game again.';
    } else if (s.rating !== null && losses.length) {
      const old = s.rating, r = update(old, elo, score, 24);
      store.update((s) => { s.rating = r; s.history.push({ t: Date.now(), kind: 'game', rating: r }); });
      note += `Rating ${old} → ${r}`;
    } else if (s.rating === null) {
      note += 'Play the placement game to get a rating.';
    }
    $('.summary').textContent = note;
  }
  const over = () => {
    if (chess.isCheckmate()) finish(chess.turn() === me ? 0 : 1, chess.turn() === me ? 'Checkmate — you lost' : 'Checkmate — you won!');
    else finish(0.5, 'Draw');
  };

  async function botTurn() {
    if (!alive || ended) return;
    if (chess.isGameOver()) return over();
    if (chess.turn() === me) return;
    const uci = await pickMove(chess.fen(), elo);
    if (!alive || ended) return;
    const m = chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
    sync([m.from, m.to]);
    if (chess.isGameOver()) return over();
    prevEval = await evaluate(chess.fen());
  }

  async function userMoved() {
    const gameOver = chess.isGameOver();
    // Opponent-view eval after the user's move; a finished game costs nothing.
    const after = gameOver ? -prevEval : await evaluate(chess.fen());
    if (!alive || ended) return;
    losses.push(cpl(prevEval, after));
    if (placement && losses.length % 4 === 0) { elo = nextBotElo(acpl()); showLvl(); }
    botTurn();
  }

  cg.set({
    movable: {
      events: {
        after: (from, to) => {
          // ponytail: always promotes to queen
          chess.move({ from, to, promotion: 'q' });
          sync([from, to]);
          userMoved();
        },
      },
    },
  });
  $('#resign').onclick = () => finish(0, 'You resigned');
  sync();
  (async () => {
    if (me === 'w') prevEval = await evaluate(chess.fen());
    botTurn();
  })();
  return () => { alive = false; cg.destroy(); };
};
