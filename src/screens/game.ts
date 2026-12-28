import { Chess } from 'chess.js';
import { Chessground } from 'chessground';
import type { Api } from 'chessground/api';
import type { Key } from 'chessground/types';
import { pickMove } from '../bots';
import { analyse, evaluate } from '../engine';
import * as store from '../store';
import { cpl, nextBotElo, placementElo, update } from '../elo';
import { accuracy, askPromotion, esc, nav, tier } from '../ui';

export type Screen = (el: HTMLElement, q: URLSearchParams) => void | (() => void);

export const game: Screen = (el, q) => {
  const placement = q.get('mode') === 'placement';
  const coach = q.get('coach') === '1' && !placement;
  let elo = +(q.get('elo') ?? 1200);
  const c = q.get('color') ?? 'random';
  const me: 'w' | 'b' = c === 'w' || c === 'b' ? c : Math.random() < 0.5 ? 'w' : 'b';
  const chess = new Chess();
  nav.locked = true;
  let alive = true, ended = false;
  let prevEval = 20, prevBest = ''; // analysis for the user's side, before their next move
  let busy = false, lm: [Key, Key] | undefined;
  const losses: number[] = [];
  const mistakes: { n: number; san: string; loss: number }[] = [];
  const acpl = () => losses.reduce((a, b) => a + b, 0) / (losses.length || 1);

  el.innerHTML = `
    <div class="gamebar"><span>🤖 <b>${placement ? 'Placement bot' : 'Bot'}</b></span><span class="chip" id="lvl"></span></div>
    <div class="board"></div>
    <div class="gamebar"><span>🙂 <b>You</b></span><span class="chip">${me === 'w' ? 'White' : 'Black'}${coach ? ' · 🎓 coach' : ''}</span></div>
    <div class="moves" id="moves"></div>
    <div class="banner info" id="msg"></div>
    <div class="card coach" id="coach" hidden></div>
    <div class="row" id="actions">${coach ? '<button id="hint">💡 Best move</button>' : ''}<button id="resign">Resign</button></div>
    <div class="card" id="summary" hidden></div>`;
  const $ = (s: string) => el.querySelector(s) as HTMLElement;
  const showLvl = () => ($('#lvl').textContent = placement ? `adapting · ${elo}` : `${elo} Elo`);
  showLvl();
  const say = (t: string, kind = 'info') => { $('#msg').textContent = t; $('#msg').className = `banner ${kind}`; };
  const cg: Api = Chessground($('.board'), { orientation: me === 'w' ? 'white' : 'black' });

  const dests = () => {
    const d = new Map<Key, Key[]>();
    for (const m of chess.moves({ verbose: true })) d.set(m.from, [...(d.get(m.from) ?? []), m.to]);
    return d;
  };
  const sync = (last?: [Key, Key]) => {
    if (last) lm = last;
    const mine = chess.turn() === me && !chess.isGameOver() && !ended && !busy;
    cg.set({
      fen: chess.fen(), turnColor: chess.turn() === 'w' ? 'white' : 'black',
      check: chess.isCheck(), lastMove: lm, drawable: { autoShapes: [] },
      movable: { free: false, color: mine ? (me === 'w' ? 'white' : 'black') : undefined, dests: mine ? dests() : new Map() },
    });
    const h = chess.history();
    $('#moves').innerHTML = h.map((m, i) => (i % 2 ? '' : `<em>${i / 2 + 1}.</em>`) + `<span>${m}</span>`).join('');
    $('#moves').scrollLeft = 1e5;
    if (!ended && !chess.isGameOver()) say(mine ? 'Your move' : busy && chess.turn() === me ? 'Analysing…' : 'Bot is thinking…');
  };

  /** score from the user's view: 1 win, .5 draw, 0 loss. */
  function finish(score: number, text: string) {
    if (ended) return;
    ended = true;
    nav.locked = false;
    sync();
    say(text, score === 1 ? 'ok' : score === 0 ? 'bad' : 'info');
    const s = store.get();
    let rows = '';
    if (losses.length) rows += `<div class="stat"><b>${accuracy(acpl())}%</b><span>accuracy</span></div>`;
    if (placement && losses.length >= 3) {
      const r = placementElo(acpl(), elo, score);
      store.update((s) => {
        s.rating = r; s.puzzleRating = r; s.recent = [];
        s.history.push({ t: Date.now(), kind: 'placement', rating: r });
      });
      rows = `<div class="stat big"><b>${r}</b><span>${tier(r)} · your Elo</span></div>` + rows;
    } else if (placement) {
      rows += '<p>Too short to rate. Play the placement game again.</p>';
    } else if (coach) {
      rows += '<p>Coach games don\'t change your rating.</p>';
    } else if (s.rating !== null && losses.length) {
      const old = s.rating, r = update(old, elo, score, 24);
      store.update((s) => { s.rating = r; s.history.push({ t: Date.now(), kind: 'game', rating: r }); });
      rows = `<div class="stat big"><b>${r}</b><span>Elo ${r >= old ? '+' : '−'}${Math.abs(r - old)}</span></div>` + rows;
    } else if (s.rating === null) {
      rows += '<p>Play the placement game to get a rating.</p>';
    }
    const worst = mistakes.filter((m) => m.loss >= 150).sort((a, b) => b.loss - a.loss).slice(0, 3);
    if (worst.length) {
      rows += `<h3>Biggest mistakes</h3><ul>${worst.map((m) =>
        `<li>Move ${m.n}: <b>${esc(m.san)}</b> <small>(cost about ${(m.loss / 100).toFixed(1)} pawns)</small></li>`).join('')}</ul>`;
    }
    $('#summary').innerHTML = `<div class="stats">${rows}</div>`;
    $('#summary').hidden = false;
    const again = placement ? `#/game?mode=placement&color=random&n=${Date.now()}` : `#/game?elo=${q.get('elo') ?? elo}&color=${c}${coach ? '&coach=1' : ''}&n=${Date.now()}`;
    $('#actions').innerHTML = `<a class="btn primary" href="${again}">${placement ? 'Retry' : 'Play again'}</a>
      <a class="btn" href="#/puzzles">Puzzles</a><a class="btn" href="#/">Home</a>`;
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
    await think();
  }

  /** Analyse the position before the user moves (needed for accuracy and coaching). */
  async function think() {
    busy = true; sync();
    const a = await analyse(chess.fen());
    if (!alive || ended) return;
    prevEval = a.cp; prevBest = a.best;
    busy = false; sync();
  }

  const bestSan = (fen: string, uci: string) =>
    new Chess(fen).move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });

  /** Coach verdict after the user's move. Returns true if play should pause for the user's decision. */
  function coachVerdict(mv: { from: string; to: string; promotion?: string }, fenB: string, loss: number): boolean {
    const uci = mv.from + mv.to + (mv.promotion ?? '');
    if (uci === prevBest) { say('Best move! ✔', 'ok'); return false; }
    if (loss < 80) { say(loss < 30 ? 'Good move' : 'Playable', 'ok'); return false; }
    const b = bestSan(fenB, prevBest);
    const kind = loss >= 300 ? ['Blunder', 'bad'] : loss >= 150 ? ['Mistake', 'bad'] : ['Inaccuracy', 'warn'];
    const why = b.san.includes('#') ? ' It was checkmate.' : b.captured ? ' It wins material.' : b.san.includes('+') ? ' It gives check.' : '';
    const box = $('#coach');
    box.className = `card coach ${kind[1]}`;
    box.innerHTML = `<b>${kind[0]} — that cost about ${(loss / 100).toFixed(1)} pawns</b>
      Better was <b style="display:inline">${esc(b.san)}</b>.${why}
      <div class="row"><button class="primary" id="undo">Take it back</button><button id="go">Continue</button></div>`;
    box.hidden = false;
    cg.setAutoShapes([{ orig: b.from as Key, dest: b.to as Key, brush: 'green' }, { orig: mv.from as Key, dest: mv.to as Key, brush: 'red' }]);
    say('Coach has a suggestion', 'info');
    $('#undo').onclick = () => {
      box.hidden = true; chess.undo(); losses.pop(); mistakes.pop(); lm = undefined;
      sync(); say('Try again — find a better move');
    };
    $('#go').onclick = () => { box.hidden = true; sync(); botTurn(); };
    return true;
  }

  async function userMoved(mv: { from: string; to: string; promotion?: string; san: string }, fenB: string) {
    const gameOver = chess.isGameOver();
    // eval for the opponent after the user's move; a finished game costs nothing
    const after = gameOver ? -prevEval : await evaluate(chess.fen());
    if (!alive || ended) return;
    const loss = cpl(prevEval, after);
    losses.push(loss);
    mistakes.push({ n: Math.ceil(chess.history().length / 2), san: mv.san, loss });
    if (coach && !gameOver && coachVerdict(mv, fenB, loss)) return;
    if (placement && losses.length % 4 === 0) { elo = nextBotElo(acpl()); showLvl(); }
    botTurn();
  }

  cg.set({
    movable: {
      events: {
        after: async (from, to) => {
          const cand = chess.moves({ verbose: true }).find((m) => m.from === from && m.to === to);
          const promotion = cand?.promotion ? await askPromotion(me) : undefined;
          const fenB = chess.fen();
          const mv = chess.move({ from, to, promotion });
          sync([from, to]);
          userMoved(mv, fenB);
        },
      },
    },
  });
  $('#resign').onclick = () => { if (confirm('Resign this game?')) finish(0, 'You resigned'); };
  sync();
  (async () => {
    if (me === 'w') await think();
    botTurn();
  })();
  if (coach) $('#hint').onclick = () => {
    if (busy || ended || chess.turn() !== me || !prevBest) return;
    cg.setAutoShapes([{ orig: prevBest.slice(0, 2) as Key, dest: prevBest.slice(2, 4) as Key, brush: 'green' }]);
  };
  return () => { alive = false; nav.locked = false; cg.destroy(); };
};
