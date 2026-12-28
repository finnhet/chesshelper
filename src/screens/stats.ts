import * as store from '../store';
import type { Screen } from './game';

function chart(points: number[]) {
  if (points.length < 2) return '<p>Play more to see your rating trend.</p>';
  const lo = Math.min(...points) - 20, hi = Math.max(...points) + 20;
  const xy = points.map((p, i) => `${(i / (points.length - 1)) * 300},${100 - ((p - lo) / (hi - lo)) * 100}`).join(' ');
  return `<svg viewBox="-4 -4 308 108" width="100%"><polyline fill="none" stroke="#7fa650" stroke-width="2" points="${xy}"/></svg>
    <small>${Math.round(lo + 20)} – ${Math.round(hi - 20)}</small>`;
}

export const stats: Screen = (el) => {
  const s = store.get();
  const games = s.history.filter((h) => h.kind !== 'puzzle').map((h) => h.rating);
  const pz = s.history.filter((h) => h.kind === 'puzzle').map((h) => h.rating);
  el.innerHTML = `<h1>Stats</h1>
    <h3>Game rating: ${s.rating ?? '—'}</h3>${chart(games)}
    <h3>Puzzle rating: ${s.puzzleRating}</h3>${chart(pz)}
    <p>Solved ${s.solved} · Failed ${s.failed} · Streak ${s.streak} · Best streak ${s.best}</p>
    <div class="row"><button id="reset">Reset all data</button></div>`;
  (el.querySelector('#reset') as HTMLElement).onclick = () => {
    if (confirm('Delete your rating and progress?')) { store.reset(); location.hash = '#/'; }
  };
};
