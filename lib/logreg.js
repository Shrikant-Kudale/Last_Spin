import { SIGNALS } from './signals.js';
import { sigmoid } from './scoring.js';
const D = SIGNALS.length;

// Class-weighted, L2-regularised logistic regression by batch gradient descent on standardised features.
export function trainLogReg(X, y, n, { iters = 300, lr = 0.4, l2 = 1e-3 } = {}) {
  const mean = new Array(D).fill(0), std = new Array(D).fill(0);
  for (let i = 0; i < n; i++) for (let j = 0; j < D; j++) mean[j] += X[i * D + j] / n;
  for (let i = 0; i < n; i++) for (let j = 0; j < D; j++) std[j] += (X[i * D + j] - mean[j]) ** 2 / n;
  for (let j = 0; j < D; j++) std[j] = Math.sqrt(std[j]) || 1;
  let P = 0;
  for (let i = 0; i < n; i++) P += y[i];
  const wpos = Math.min(20, Math.max(1, (n - P) / Math.max(1, P)));
  const Z = new Float64Array(n * D);
  for (let i = 0; i < n; i++) for (let j = 0; j < D; j++) Z[i * D + j] = (X[i * D + j] - mean[j]) / std[j];
  const w = new Array(D).fill(0);
  let b = 0;
  const tw = n - P + P * wpos;
  for (let it = 0; it < iters; it++) {
    const gw = new Array(D).fill(0);
    let gb = 0;
    for (let i = 0; i < n; i++) {
      let z = b;
      for (let j = 0; j < D; j++) z += w[j] * Z[i * D + j];
      const e = (sigmoid(z) - y[i]) * (y[i] ? wpos : 1);
      gb += e;
      for (let j = 0; j < D; j++) gw[j] += e * Z[i * D + j];
    }
    for (let j = 0; j < D; j++) w[j] -= lr * (gw[j] / tw + l2 * w[j]);
    b -= (lr * gb) / tw;
  }
  return { w, b, mean, std };
}
