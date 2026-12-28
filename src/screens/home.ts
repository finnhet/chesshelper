import type { Screen } from './game';
import * as store from '../store';
import { MIN_ELO, MAX_ELO } from '../bots';

export const home: Screen = (el) => {
  const s = store.get();
  el.innerHTML = `<h1>ChessHelper</h1>
    <p class="big">${s.rating ?? '—'} <small>Elo</small></p>
    ${s.rating === null ? '<p>No rating yet. Play one game against an adaptive bot to find your level.</p><div class="row"><a class="btn primary" href="#/game?mode=placement&color=random">Start placement game</a></div>' : ''}
    <h3>Play a bot</h3>
    <label>Bot strength: <b id="e">1200</b>
      <input id="elo" type="range" min="${MIN_ELO}" max="${MAX_ELO}" step="50" value="1200"></label>
    <label>Colour <select id="col"><option value="random">Random</option><option value="w">White</option><option value="b">Black</option></select></label>
    <div class="row"><button id="play">Play</button></div>`;
  const elo = el.querySelector('#elo') as HTMLInputElement;
  elo.oninput = () => ((el.querySelector('#e') as HTMLElement).textContent = elo.value);
  (el.querySelector('#play') as HTMLElement).onclick = () => {
    location.hash = `#/game?elo=${elo.value}&color=${(el.querySelector('#col') as HTMLSelectElement).value}`;
  };
};
