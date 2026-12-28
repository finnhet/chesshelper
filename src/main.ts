import 'chessground/assets/chessground.base.css';
import 'chessground/assets/chessground.brown.css';
import 'chessground/assets/chessground.cburnett.css';
import './style.css';
import type { Screen } from './screens/game';
import { game } from './screens/game';
import { home } from './screens/home';
import { puzzles } from './screens/puzzles';
import { learn } from './screens/learn';
import { stats } from './screens/stats';

const routes: Record<string, Screen> = { '': home, game, puzzles, learn, stats };
const app = document.getElementById('app')!;
let dispose: void | (() => void);

function route() {
  dispose?.();
  const [path, query] = location.hash.slice(2).split('?');
  app.innerHTML = '';
  document.body.classList.toggle('ingame', path === 'game');
  document.querySelectorAll('nav a').forEach((a) => a.classList.toggle('on', a.getAttribute('href') === `#/${path}`));
  window.scrollTo(0, 0);
  dispose = (routes[path] ?? home)(app, new URLSearchParams(query));
}
addEventListener('hashchange', route);
route();
