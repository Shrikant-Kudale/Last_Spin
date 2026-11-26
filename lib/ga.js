import { SIGNALS } from './signals.js';
import { DEFAULT_PARAMS, fuzzyScores } from './scoring.js';
import { fastAP } from './metrics.js';

export const mulberry32 = (a) => () => {
  a |= 0; a = (a + 0x6d2b79f5) | 0;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const clone = (p) => ({ a: [...p.a], lo: [...p.lo], hi: [...p.hi], w: [...p.w] });

function normalize(p) {
  SIGNALS.forEach((s, j) => {
    const R = s.max - s.min;
    p.lo[j] = Math.min(Math.max(p.lo[j], s.min), s.max - 0.1 * R);
    p.hi[j] = Math.min(Math.max(p.hi[j], p.lo[j] + 0.05 * R), s.max);
    p.w[j] = Math.min(1, Math.max(0.05, p.w[j]));
  });
  if (!p.a.some(Boolean)) p.a[0] = 1;
  return p;
}

// Genetic algorithm: chromosome = per-signal {active, lo, hi, weight}.
// Fitness = average precision on the TRAIN period minus a small penalty per active signal.
export async function runGA({ X, y, n, popSize = 40, generations = 25, seed = 7, onProgress }) {
  const r = mulberry32(seed);
  const g = () => { let u = 0, v = 0; while (!u) u = r(); while (!v) v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
  const random = () => normalize({
    a: SIGNALS.map(() => (r() < 0.7 ? 1 : 0)),
    lo: SIGNALS.map((s) => s.min + r() * 0.5 * (s.max - s.min)),
    hi: SIGNALS.map((s) => s.min + (0.3 + 0.7 * r()) * (s.max - s.min)),
    w: SIGNALS.map(() => 0.2 + 0.8 * r()),
  });
  const fit = (p) => fastAP(fuzzyScores(p, X, n), y) - 0.004 * p.a.reduce((x, v) => x + v, 0);
  let pop = [clone(DEFAULT_PARAMS), ...Array.from({ length: popSize - 1 }, random)].map((p) => ({ p, f: fit(p) }));
  const top = (arr) => arr.reduce((a, b) => (b.f > a.f ? b : a));
  let best = top(pop);
  const history = [];
  for (let gen = 1; gen <= generations; gen++) {
    pop.sort((a, b) => b.f - a.f);
    const next = pop.slice(0, 2).map((e) => ({ p: clone(e.p), f: e.f }));
    const pick = () => { let b = pop[Math.floor(r() * pop.length)]; for (let k = 0; k < 2; k++) { const c = pop[Math.floor(r() * pop.length)]; if (c.f > b.f) b = c; } return b.p; };
    while (next.length < popSize) {
      const A = pick(), B = pick(), c = clone(A);
      SIGNALS.forEach((s, j) => {
        if (r() < 0.5) { c.a[j] = B.a[j]; c.lo[j] = B.lo[j]; c.hi[j] = B.hi[j]; c.w[j] = B.w[j]; }
        const R = s.max - s.min;
        if (r() < 0.15) { if (r() < 0.2) c.a[j] = 1 - c.a[j]; c.lo[j] += g() * 0.08 * R; c.hi[j] += g() * 0.08 * R; c.w[j] += g() * 0.12; }
      });
      normalize(c);
      next.push({ p: c, f: fit(c) });
    }
    pop = next; best = top(pop);
    const h = { gen, best: best.f, mean: pop.reduce((s, e) => s + e.f, 0) / pop.length };
    history.push(h);
    if (onProgress) onProgress(h);
    await new Promise((res) => setTimeout(res, 0));
  }
  return { params: clone(best.p), fitness: best.f, history };
}
