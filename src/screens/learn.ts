import type { Screen } from './game';

const files = import.meta.glob('../content/*.md', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
const articles = Object.entries(files).map(([path, md]) => {
  const slug = path.split('/').pop()!.replace('.md', '');
  const [cat] = slug.split('-');
  return { slug, cat, title: md.split('\n')[0].replace(/^# /, ''), md };
});
const CATS: Record<string, string> = { principles: 'Principles', openings: 'Openings', tactics: 'Tactics', endgames: 'Endgames' };

const esc = (s: string) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]!);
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
    el.innerHTML = `<a href="#/learn">← All tips</a><article>${render(a.md)}</article>`;
    return;
  }
  el.innerHTML = '<h1>Learn</h1>' + Object.entries(CATS).map(([c, name]) =>
    `<h3>${name}</h3><div class="list">${articles.filter((x) => x.cat === c)
      .map((x) => `<a class="btn" href="#/learn?a=${x.slug}">${esc(x.title)}</a>`).join('')}</div>`).join('');
};
