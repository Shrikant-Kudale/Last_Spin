import { SIGNALS, tx, IDX } from './signals.js';
const D = SIGNALS.length;
const clamp = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
export const sigmoid = (z) => 1 / (1 + Math.exp(-z));

export const DEFAULT_PARAMS = {
  a: SIGNALS.map(() => 1),
  lo: SIGNALS.map((s) => s.lo),
  hi: SIGNALS.map((s) => s.hi),
  w: SIGNALS.map((s) => s.w),
};

// Fuzzy risk: each signal gets a "bad" membership in [0,1] (linear ramp lo->hi),
// scaled by a weight; signals are combined with the probabilistic-OR t-conorm 1 - prod(1 - w*mu).
export function fuzzyScores(p, X, n) {
  const out = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    let keep = 1;
    for (let j = 0; j < D; j++) {
      if (!p.a[j]) continue;
      keep *= 1 - p.w[j] * clamp((X[i * D + j] - p.lo[j]) / (p.hi[j] - p.lo[j]));
    }
    out[i] = 1 - keep;
  }
  return out;
}

export function logregScores(m, X, n) {
  const out = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    let z = m.b;
    for (let j = 0; j < D; j++) z += m.w[j] * ((X[i * D + j] - m.mean[j]) / m.std[j]);
    out[i] = sigmoid(z);
  }
  return out;
}

const NAIVE = ['s5', 's187', 's197', 's198'].map((k) => IDX[k]);
export function naiveScores(X, n) {
  const out = new Float64Array(n);
  for (let i = 0; i < n; i++) out[i] = NAIVE.reduce((a, j) => a + (X[i * D + j] > 0 ? 1 : 0), 0) / NAIVE.length;
  return out;
}

export function scoreAll(model, X, n) {
  if (model.type === 'logreg') return logregScores(model, X, n);
  if (model.type === 'naive') return naiveScores(X, n);
  return fuzzyScores(model.params, X, n);
}

export const rowVector = (row) => Float64Array.from(SIGNALS.map((s) => tx(s, row[s.key])));
export const scoreRow = (model, row) => scoreAll(model, rowVector(row), 1)[0];

export function reasons(model, row) {
  const x = rowVector(row);
  let c;
  if (model.type === 'logreg') c = SIGNALS.map((s, j) => Math.max(0, model.w[j] * ((x[j] - model.mean[j]) / model.std[j])));
  else if (model.type === 'naive') c = SIGNALS.map((s, j) => (NAIVE.includes(j) && x[j] > 0 ? 1 : 0));
  else {
    const p = model.params;
    c = SIGNALS.map((s, j) => (p.a[j] ? clamp((x[j] - p.lo[j]) / (p.hi[j] - p.lo[j])) * p.w[j] : 0));
  }
  return SIGNALS.map((s, j) => ({ key: s.key, name: s.name, value: row[s.key], contrib: +c[j].toFixed(4) }))
    .filter((r) => r.contrib > 0.001)
    .sort((a, b) => b.contrib - a.contrib);
}

export const bandOf = (model, score) => (score >= model.threshold ? 'Replace' : score >= model.threshold / 2 ? 'Watch' : 'Healthy');
