import { clamp } from './elo';

export const tier = (r: number | null) =>
  r === null ? 'Unrated' : r < 800 ? 'Beginner' : r < 1200 ? 'Novice' : r < 1600 ? 'Club player'
    : r < 2000 ? 'Intermediate' : r < 2400 ? 'Advanced' : 'Expert';

/** Rough Lichess-style accuracy % from average centipawn loss. */
export const accuracy = (acpl: number) => Math.round(clamp(103.17 * Math.exp(-0.04354 * acpl) - 3.17, 0, 100));

export function spark(points: number[], h = 56) {
  if (points.length < 2) return '';
  const lo = Math.min(...points), hi = Math.max(...points), span = hi - lo || 1;
  const xy = points.map((p, i) => `${(i / (points.length - 1)) * 300},${h - 4 - ((p - lo) / span) * (h - 8)}`).join(' ');
  return `<svg class="spark" viewBox="0 0 300 ${h}" preserveAspectRatio="none"><polyline points="${xy}"/></svg>`;
}

export const esc = (s: string) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]!);
