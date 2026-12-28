import * as store from '../store';
import { spark, tier } from '../ui';
import type { Screen } from './game';

export const stats: Screen = (el) => {
  const s = store.get();
  const games = s.history.filter((h) => h.kind !== 'puzzle').map((h) => h.rating);
  const pz = s.history.filter((h) => h.kind === 'puzzle').map((h) => h.rating);
  const total = s.solved + s.failed;
  el.innerHTML = `<h1>Stats</h1>
    <div class="card"><span class="muted">Game rating · ${tier(s.rating)}</span><div class="elo">${s.rating ?? '—'}</div>${spark(games, 80)}</div>
    <div class="card"><span class="muted">Puzzle rating</span><div class="elo">${s.puzzleRating}</div>${spark(pz, 80)}</div>
    <div class="card stats">
      <div class="stat"><b>${s.solved}</b><span>solved</span></div>
      <div class="stat"><b>${total ? Math.round((s.solved / total) * 100) : 0}%</b><span>success</span></div>
      <div class="stat"><b>${s.streak}</b><span>streak</span></div>
      <div class="stat"><b>${s.best}</b><span>best</span></div></div>
    <button id="reset">Reset all data</button>`;
  (el.querySelector('#reset') as HTMLElement).onclick = () => {
    if (confirm('Delete your rating and progress?')) { store.reset(); location.hash = '#/'; }
  };
};
