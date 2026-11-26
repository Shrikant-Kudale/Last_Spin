import { SIGNALS, invTx } from './signals.js';
import { pct } from './format.js';

export function buildReport(res, cur, t, c, r) {
  const rows = res.out.map((o) => `| ${o.m.name} | ${o.metrics.auc.toFixed(3)} | ${o.metrics.ap.toFixed(3)} | ${pct(o.metrics.precision)} | ${pct(o.metrics.recall)} | ${o.metrics.f1.toFixed(3)} | ${pct(o.metrics.fpr, 2)} | ${pct(o.metrics.recallAtFpr2)} |`).join('\n');
  let tuned = '';
  const g = res.out[3]?.m.params;
  if (g) tuned = '\n## GA-tuned fuzzy limits\n\n| Signal | Used | Starts to matter | Fully bad | Weight |\n|---|---|---|---|---|\n' + SIGNALS.map((s, j) => `| ${s.name} | ${g.a[j] ? 'yes' : 'no'} | ${invTx(s, g.lo[j]).toFixed(1)} ${s.unit} | ${invTx(s, g.hi[j]).toFixed(1)} ${s.unit} | ${g.w[j].toFixed(2)} |`).join('\n') + '\n';
  return `# LastSpin model report

- Train: periods up to ${res.split} (${res.trainRows} rows, ${res.trainFails} failures)
- Test: later periods (${res.testRows} rows, ${res.testFails} failures); random-guess PR-AUC = ${(res.testFails / res.testRows).toFixed(3)}

## Test-period comparison

| Model | ROC-AUC | PR-AUC | Precision | Recall | F1 | False alarm rate | Recall at 2% false alarms |
|---|---|---|---|---|---|---|---|
${rows}

## Selected model: ${cur.m.name}

Threshold ${t.toFixed(3)}: TP ${c.tp}, FP ${c.fp}, FN ${c.fn}, TN ${c.tn}; precision ${pct(r.precision)}, recall ${pct(r.recall)}.
${tuned}
Threshold and limits were chosen on the training period only. Rare failures make false alarms likely, so judge models by PR-AUC and the false-alarm budget.
`;
}
