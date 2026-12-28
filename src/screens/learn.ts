import type { Screen } from './game';
import { esc } from '../ui';
import * as store from '../store';

const files = import.meta.glob('../content/*.md', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
const articles = Object.entries(files).map(([path, md]) => {
  const slug = path.split('/').pop()!.replace('.md', '');
  const [cat] = slug.split('-');
  return { slug, cat, title: md.split('\n')[0].replace(/^# /, ''), md };
});
// [min, max] rating each article suits best
const FIT: Record<string, [number, number]> = {
  'principles-opening-rules': [0, 1100], 'principles-before-you-move': [0, 1300], 'tactics-hanging-pieces': [0, 1300],
  'principles-piece-values': [0, 1000], 'tactics-forks': [0, 1500], 'openings-traps': [0, 1200], 'principles-king-safety': [0, 1400],
  'endgames-basic-mates': [0, 1400], 'openings-e4-basics': [600, 1700], 'openings-defending-e4': [600, 1700],
  'tactics-pins-skewers': [800, 1900], 'tactics-back-rank': [800, 1800], 'tactics-discovered-attacks': [1000, 2200],
  'endgames-king-and-pawn': [1000, 2600], 'endgames-rook': [1400, 2800], 'principles-improving': [0, 2800],
};
/** Articles that fit this rating, best first. */
export const recommended = (r: number | null) =>
  articles.filter((a) => { const [lo, hi] = FIT[a.slug] ?? [0, 2800]; return r === null || (r >= lo && r <= hi); });
export const link = (a: { slug: string; title: string }) => `<a class="item" href="#/learn?a=${a.slug}"><span>${esc(a.title)}</span><i>›</i></a>`;
const CATS: Record<string, string> = { principles: 'Principles', openings: 'Openings', tactics: 'Tactics', endgames: 'Endgames' };

const inline = (s: string) => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\*(.+?)\*/g, '<i>$1</i>');
/** Tiny markdown: # heading, "- " / "1. " list items, paragraphs, **bold**, *italic*. */
function render(md: string) {
  let html = '', list = false;
  for (const l of md.split('\n')) {
    const li = /^(?:- |\d+\. )(.*)/.exec(l);
    if (li && !list) { html += '<ul>'; list = true; }
    if (!li && list) { html += '</ul>'; list = false; }
    html += l.startsWith('# ') ? `<h2>${inline(l.slice(2))}</h2>` : li ? `<li>${inline(li[1])}</li>` : l.trim() ? `<p>${inline(l)}</p>` : '';
  }
  return html + (list ? '</ul>' : '');
}

export const learn: Screen = (el, q) => {
  const a = articles.find((x) => x.slug === q.get('a'));
  if (a) {
    el.innerHTML = `<a class="back" href="#/learn">‹ All tips</a><article class="card">${render(a.md)}</article>`;
    return;
  }
  const r = store.get().rating;
  el.innerHTML = '<h1>Learn</h1>' +
    `<div class="card"><h3>${r === null ? 'Start here' : `Picked for ${r} Elo`}</h3><div class="list">${recommended(r).slice(0, 5).map(link).join('')}</div></div>` +
    Object.entries(CATS).map(([c, name]) =>
      `<h3 class="sect">${name}</h3><div class="card list">${articles.filter((x) => x.cat === c).map(link).join('')}</div>`).join('');
};
