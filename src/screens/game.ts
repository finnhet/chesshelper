import { Chess } from 'chess.js';
import { Chessground } from 'chessground';
import type { Api } from 'chessground/api';
import type { Key } from 'chessground/types';
import { pickMove } from '../bots';

export type Screen = (el: HTMLElement, q: URLSearchParams) => void | (() => void);

export const game: Screen = (el, q) => {
  const elo = +(q.get('elo') ?? 1200);
  const c = q.get('color') ?? 'random';
  const me: 'w' | 'b' = c === 'w' || c === 'b' ? c : Math.random() < 0.5 ? 'w' : 'b';
  const chess = new Chess();
  let alive = true;

  el.innerHTML = `<h2>vs Bot ${elo}</h2><div class="board"></div><p class="status"></p>
    <div class="row"><button id="resign">Resign</button><a class="btn" href="#/">Home</a></div>`;
  const status = el.querySelector('.status') as HTMLElement;
  const cg: Api = Chessground(el.querySelector('.board') as HTMLElement, { orientation: me === 'w' ? 'white' : 'black' });

  const dests = () => {
    const d = new Map<Key, Key[]>();
    for (const m of chess.moves({ verbose: true })) d.set(m.from, [...(d.get(m.from) ?? []), m.to]);
    return d;
  };
  const sync = (last?: [Key, Key]) => {
    const mine = chess.turn() === me && !chess.isGameOver();
    cg.set({
      fen: chess.fen(), turnColor: chess.turn() === 'w' ? 'white' : 'black',
      check: chess.isCheck(), lastMove: last,
      movable: { free: false, color: mine ? (me === 'w' ? 'white' : 'black') : undefined, dests: mine ? dests() : new Map() },
    });
    status.textContent = chess.isGameOver() ? result() : mine ? 'Your move' : 'Bot thinking…';
  };
  const result = () =>
    chess.isCheckmate() ? (chess.turn() === me ? 'Checkmate — you lost' : 'Checkmate — you won!') : 'Draw';

  async function botTurn() {
    if (!alive || chess.isGameOver() || chess.turn() === me) return;
    const uci = await pickMove(chess.fen(), elo);
    if (!alive) return;
    const m = chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
    sync([m.from, m.to]);
  }

  cg.set({
    movable: {
      events: {
        after: (from, to) => {
          // ponytail: always promotes to queen
          chess.move({ from, to, promotion: 'q' });
          sync([from, to]);
          botTurn();
        },
      },
    },
  });
  (el.querySelector('#resign') as HTMLElement).onclick = () => { location.hash = '#/'; };
  sync();
  botTurn();
  return () => { alive = false; cg.destroy(); };
};
