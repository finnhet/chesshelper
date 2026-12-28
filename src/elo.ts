export const clamp = (n: number, a: number, b: number) => Math.min(b, Math.max(a, n));

export const expected = (r: number, opp: number) => 1 / (1 + 10 ** ((opp - r) / 400));
/** score: 1 win, 0.5 draw, 0 loss */
export const update = (r: number, opp: number, score: number, k = 32) =>
  Math.round(r + k * (score - expected(r, opp)));

/** Centipawns lost on one move. before = eval for mover pre-move; afterOpp = eval for opponent post-move. */
export const cpl = (before: number, afterOpp: number) => clamp(before + afterOpp, 0, 300);

/** Average centipawn loss -> rough Elo. ponytail: heuristic curve, tune the 3200/45 knobs against real play. */
export const acplToElo = (acpl: number) => clamp(Math.round(3200 * Math.exp(-acpl / 45)), 400, 2800);

/** Bot level to use next during placement, from the user's play so far. */
export const nextBotElo = (acpl: number) => clamp(acplToElo(acpl), 600, 2400);

/** Final placement rating: half accuracy, half "who did you beat / lose to". */
export const placementElo = (acpl: number, botElo: number, score: number) =>
  clamp(Math.round(0.5 * acplToElo(acpl) + 0.5 * (botElo + (score - 0.5) * 400)), 400, 2800);
