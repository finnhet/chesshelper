import type { Screen } from './game';
import * as store from '../store';
import { clamp } from '../elo';
import { MIN_ELO, MAX_ELO } from '../bots';
import { spark, tier } from '../ui';
import { link, recommended } from './learn';

const setup = (id: string, title: string, blurb: string) => `<details class="card" id="${id}"><summary>${title}</summary>
    ${blurb ? `<p>${blurb}</p>` : ''}
    <label>Bot strength <b class="e"></b>
      <input class="elo" type="range" min="${MIN_ELO}" max="${MAX_ELO}" step="50"></label>
    <label>Colour <select class="col"><option value="random">Random</option><option value="w">White</option><option value="b">Black</option></select></label>
    <button class="primary play">Play</button></details>`;

export const home: Screen = (el) => {
  const s = store.get(), r = s.rating;
  const pts = s.history.filter((h) => h.kind !== 'puzzle').map((h) => h.rating);
  const lvl = (d: number) => clamp(Math.round(((r ?? 1200) + d) / 50) * 50, MIN_ELO, MAX_ELO);
  const go = (elo: number) => `#/game?elo=${elo}&color=random`;
  const tips = recommended(r), tip = tips[Math.floor(Date.now() / 864e5) % (tips.length || 1)];

  el.innerHTML = `<h1>ChessHelper</h1>
  ${r === null ? `<div class="card hero"><h3>What's your level?</h3>
      <p>Play one game against a bot that adapts to you. It sets your starting Elo, and puzzles, bots and tips all follow from it.</p>
      <a class="btn primary" href="#/game?mode=placement&color=random">Start placement game</a></div>`
  : `<div class="card rating"><div><span class="muted">${tier(r)}</span><div class="elo">${r}</div></div>
      <div class="side">${spark(pts)}<span class="muted">Puzzles ${s.puzzleRating}</span></div></div>
    <h3 class="sect">Play at your level</h3>
    <div class="trio">
      <a class="btn" href="${go(lvl(-150))}"><small>Easier</small><b>${lvl(-150)}</b></a>
      <a class="btn primary" href="${go(lvl(0))}"><small>Even</small><b>${lvl(0)}</b></a>
      <a class="btn" href="${go(lvl(150))}"><small>Harder</small><b>${lvl(150)}</b></a>
    </div>
    <a class="item card" href="#/puzzles"><span>Puzzles around ${s.puzzleRating}<small>${s.streak ? `🔥 ${s.streak} in a row` : 'Train tactics'}</small></span><i>›</i></a>`}
  ${setup('coach', '🎓 Coach mode', 'Pick a bot. After each move the coach tells you if there was a better one, shows it on the board, and lets you take the move back.')}
  ${setup('custom', 'Custom game', '')}
  ${tip ? `<h3 class="sect">Tip for you</h3><div class="card list">${link(tip)}</div>` : ''}
  ${r !== null ? '<a class="muted center" href="#/game?mode=placement&color=random">Re-check my rating</a>' : ''}`;
  for (const id of ['coach', 'custom']) {
    const box = el.querySelector(`#${id}`) as HTMLElement, $ = (c: string) => box.querySelector(c) as HTMLInputElement;
    $('.elo').value = String(lvl(0)); $('.e').textContent = $('.elo').value;
    $('.elo').oninput = () => ($('.e').textContent = $('.elo').value);
    $('.play').onclick = () => {
      location.hash = `#/game?elo=${$('.elo').value}&color=${$('.col').value}${id === 'coach' ? '&coach=1' : ''}`;
    };
  }
};
