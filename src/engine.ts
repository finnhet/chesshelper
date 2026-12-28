// Stockfish (WASM, single thread) in a Web Worker. Everything stays on-device.
const worker = new Worker('stockfish/stockfish-19-lite-single.js');
let listener: ((line: string) => void) | null = null;
worker.onmessage = (e) => listener?.(String(e.data));
const send = (c: string) => worker.postMessage(c);

// One UCI conversation at a time.
let chain: Promise<unknown> = Promise.resolve();
function ask<T>(cmds: string[], parse: (line: string) => T | undefined): Promise<T> {
  const p = chain.then(() => new Promise<T>((res) => {
    listener = (l) => {
      const r = parse(l);
      if (r !== undefined) { listener = null; res(r); }
    };
    cmds.forEach(send);
  }));
  chain = p.catch(() => {});
  return p;
}

const ready = ask(['uci'], (l) => (l === 'uciok' ? true : undefined)).then(() =>
  ask(['isready'], (l) => (l === 'readyok' ? true : undefined)));

const clamp = (n: number, a: number, b: number) => Math.min(b, Math.max(a, n));

/** Best move (UCI like "e2e4") with Stockfish's built-in Elo limiter (1320–3190). */
export async function bestMove(fen: string, elo: number, movetime = 400): Promise<string> {
  await ready;
  return ask([
    'setoption name UCI_LimitStrength value true',
    `setoption name UCI_Elo value ${clamp(Math.round(elo), 1320, 3190)}`,
    `position fen ${fen}`,
    `go movetime ${movetime}`,
  ], (l) => (l.startsWith('bestmove') ? l.split(' ')[1] : undefined));
}

/** Full-strength eval in centipawns from the side to move's view. Mate = ±10000. */
export async function evaluate(fen: string, depth = 10): Promise<number> {
  await ready;
  let cp = 0;
  return ask([
    'setoption name UCI_LimitStrength value false',
    `position fen ${fen}`,
    `go depth ${depth}`,
  ], (l) => {
    const m = / score (cp|mate) (-?\d+)/.exec(l);
    if (m) cp = m[1] === 'cp' ? +m[2] : Math.sign(+m[2]) * 10000;
    return l.startsWith('bestmove') ? cp : undefined;
  });
}
