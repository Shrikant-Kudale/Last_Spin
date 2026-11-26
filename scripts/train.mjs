// Offline training of the shipped model (data/model.json) using the same code the browser Lab uses.
import fs from 'node:fs';
import { toRows, buildDataset, splitByPeriod } from '../lib/dataset.js';
import { runGA } from '../lib/ga.js';
import { trainLogReg } from '../lib/logreg.js';
import { scoreAll, DEFAULT_PARAMS } from '../lib/scoring.js';
import { bestThreshold, summarize } from '../lib/metrics.js';

const through = process.argv.find((a) => a.startsWith('--through='))?.split('=')[1] || '2022Q1';
const file = process.argv.find((a) => a.startsWith('--data='))?.split('=')[1] || 'public/data/fleet.json';
const json = JSON.parse(fs.readFileSync(file, 'utf8'));
const { train, test } = splitByPeriod(toRows(json), through);
const tr = buildDataset(train), te = buildDataset(test);
console.log(`train <= ${through}: ${tr.n} rows / ${tr.y.reduce((a, b) => a + b, 0)} failures | test: ${te.n} rows / ${te.y.reduce((a, b) => a + b, 0)} failures`);

const ga = await runGA({ X: tr.X, y: tr.y, n: tr.n, popSize: 50, generations: 40, seed: 7 });
const lr = trainLogReg(tr.X, tr.y, tr.n);
const cands = [
  { type: 'naive', name: 'Naive rule' },
  { type: 'fuzzy', name: 'Fuzzy baseline', params: DEFAULT_PARAMS },
  { type: 'logreg', name: 'Logistic regression', ...lr },
  { type: 'fuzzy', name: 'GA-tuned fuzzy', params: ga.params },
];
const rep = {};
for (const m of cands) {
  m.threshold = bestThreshold(scoreAll(m, tr.X, tr.n), tr.y);
  const s = summarize(scoreAll(m, te.X, te.n), te.y, m.threshold);
  rep[m.name] = s;
  console.log(m.name.padEnd(20), `AUC ${s.auc.toFixed(3)}  AP ${s.ap.toFixed(3)}  P ${s.precision.toFixed(3)}  R ${s.recall.toFixed(3)}  FPR ${s.fpr.toFixed(4)}`);
}
const g = cands[3];
const model = { version: 'v1-ga-fuzzy', type: 'fuzzy', name: 'GA-tuned fuzzy health score (v1)', params: g.params, threshold: g.threshold, trainedThrough: through, trainedOn: { rows: tr.n, failures: tr.y.reduce((a, b) => a + b, 0) }, metrics: { test: rep['GA-tuned fuzzy'] } };
fs.mkdirSync('data', { recursive: true });
fs.writeFileSync('data/model.json', JSON.stringify(model, null, 2));
console.log('wrote data/model.json');
