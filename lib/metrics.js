// Ranking metrics for rare-event prediction. Scores >= threshold are predicted "will fail".
export function curves(s, y) {
  const n = s.length, idx = new Array(n);
  for (let i = 0; i < n; i++) idx[i] = i;
  idx.sort((a, b) => s[b] - s[a]);
  let P = 0;
  for (let i = 0; i < n; i++) P += y[i] ? 1 : 0;
  const N = n - P;
  let tp = 0, fp = 0, prevRec = 0, prevFpr = 0, ap = 0, auc = 0;
  const roc = [[0, 0]], pr = [], th = [];
  for (let i = 0; i < n; ) {
    let j = i;
    const sc = s[idx[i]];
    while (j < n && s[idx[j]] === sc) { if (y[idx[j]]) tp++; else fp++; j++; }
    const rec = P ? tp / P : 0, prec = tp / (tp + fp), fpr = N ? fp / N : 0;
    ap += (rec - prevRec) * prec;
    auc += ((fpr - prevFpr) * (rec + prevRec)) / 2;
    roc.push([fpr, rec]); pr.push([rec, prec]); th.push({ t: sc, tp, fp });
    prevRec = rec; prevFpr = fpr; i = j;
  }
  return { roc, pr, th, auc, ap, P, N };
}

// Allocation-light average precision used inside the GA fitness loop.
export function fastAP(s, y) {
  const n = s.length, idx = new Uint32Array(n);
  for (let i = 0; i < n; i++) idx[i] = i;
  idx.sort((a, b) => s[b] - s[a]);
  let P = 0;
  for (let i = 0; i < n; i++) P += y[i] ? 1 : 0;
  if (!P) return 0;
  let tp = 0, fp = 0, prev = 0, ap = 0;
  for (let i = 0; i < n; ) {
    let j = i;
    const sc = s[idx[i]];
    while (j < n && s[idx[j]] === sc) { if (y[idx[j]]) tp++; else fp++; j++; }
    const rec = tp / P;
    ap += (rec - prev) * (tp / (tp + fp));
    prev = rec; i = j;
  }
  return ap;
}

export function confusion(s, y, t) {
  let tp = 0, fp = 0, tn = 0, fn = 0;
  for (let i = 0; i < s.length; i++) {
    const p = s[i] >= t;
    if (p && y[i]) tp++; else if (p) fp++; else if (y[i]) fn++; else tn++;
  }
  return { tp, fp, tn, fn };
}

export function rates(c) {
  const precision = c.tp + c.fp ? c.tp / (c.tp + c.fp) : 0;
  const recall = c.tp + c.fn ? c.tp / (c.tp + c.fn) : 0;
  return { precision, recall, f1: precision + recall ? (2 * precision * recall) / (precision + recall) : 0, fpr: c.fp + c.tn ? c.fp / (c.fp + c.tn) : 0 };
}

export const recallAtFpr = (roc, max) => roc.reduce((b, [f, t]) => (f <= max && t > b ? t : b), 0);

export function summarize(s, y, t) {
  const cv = curves(s, y), c = confusion(s, y, t);
  return { ...c, ...rates(c), auc: cv.auc, ap: cv.ap, recallAtFpr2: recallAtFpr(cv.roc, 0.02), prevalence: cv.P / (s.length || 1), P: cv.P };
}

export function bestThreshold(s, y) {
  const cv = curves(s, y);
  let bt = 0.5, bf = -1;
  for (const g of cv.th) {
    const pr = g.tp / (g.tp + g.fp), rc = cv.P ? g.tp / cv.P : 0;
    const f = pr + rc ? (2 * pr * rc) / (pr + rc) : 0;
    if (f > bf && g.t > 0) { bf = f; bt = g.t; }
  }
  return bt;
}

export const thin = (pts, max = 220) => (pts.length <= max ? pts : pts.filter((_, i) => i % Math.ceil(pts.length / max) === 0 || i === pts.length - 1));
