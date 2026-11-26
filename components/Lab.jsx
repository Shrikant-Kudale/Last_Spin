'use client';
import { useEffect, useState } from 'react';
import { Card, Kpi } from './Ui.jsx';
import { LineChart, Bars } from './Charts.jsx';
import { buildDataset, splitByPeriod } from '../lib/dataset.js';
import { runGA } from '../lib/ga.js';
import { trainLogReg } from '../lib/logreg.js';
import { scoreAll, DEFAULT_PARAMS } from '../lib/scoring.js';
import { bestThreshold, summarize, curves, thin, confusion, rates } from '../lib/metrics.js';
import { SIGNALS, invTx } from '../lib/signals.js';
import { buildReport } from '../lib/report.js';
import { download, toCSV, pct, num } from '../lib/format.js';

const COLORS = ['var(--c-gray)', 'var(--c2)', 'var(--c3)', 'var(--c1)'];

export default function Lab({ ctx }) {
  const { rows, periods, split, setSplit, model, setModel } = ctx;
  const [pop, setPop] = useState(40), [gens, setGens] = useState(25), [seed, setSeed] = useState(7);
  const [running, setRunning] = useState(false), [hist, setHist] = useState([]), [res, setRes] = useState(null);
  const [sel, setSel] = useState(3), [thr, setThr] = useState(null), [versions, setVersions] = useState([]), [msg, setMsg] = useState('');
  useEffect(() => { try { setVersions(JSON.parse(localStorage.getItem('lastspin.versions') || '[]')); } catch {} }, []);
  const saveVersions = (v) => { setVersions(v); try { localStorage.setItem('lastspin.versions', JSON.stringify(v)); } catch {} };

  async function run() {
    setRunning(true); setHist([]); setMsg('');
    try {
      const { train, test } = splitByPeriod(rows, split);
      const tr = buildDataset(train), te = buildDataset(test);
      const Ptr = tr.y.reduce((a, b) => a + b, 0), Pte = te.y.reduce((a, b) => a + b, 0);
      if (tr.n < 200 || !te.n) throw new Error('Need at least 200 training rows and some test rows. Move the split.');
      if (!Ptr || !Pte) throw new Error('Both train and test periods need at least one failure. Move the split or load labelled data.');
      const ga = await runGA({ X: tr.X, y: tr.y, n: tr.n, popSize: pop, generations: gens, seed, onProgress: (h) => setHist((x) => [...x, h]) });
      const lr = trainLogReg(tr.X, tr.y, tr.n);
      const defs = [
        { type: 'naive', name: 'Naive rule (any bad SMART)' },
        { type: 'fuzzy', name: 'Fuzzy baseline (hand-set)', params: DEFAULT_PARAMS },
        { type: 'logreg', name: 'Logistic regression', ...lr },
        { type: 'fuzzy', name: 'GA-tuned fuzzy score', params: ga.params },
      ];
      const out = defs.map((m, k) => {
        m.threshold = bestThreshold(scoreAll(m, tr.X, tr.n), tr.y);
        const tes = scoreAll(m, te.X, te.n), cv = curves(tes, te.y);
        return { m, metrics: summarize(tes, te.y, m.threshold), roc: thin(cv.roc), pr: thin(cv.pr), tes, teY: te.y, color: COLORS[k] };
      });
      setRes({ out, trainRows: tr.n, testRows: te.n, trainFails: Ptr, testFails: Pte, split, history: ga.history });
      setSel(3); setThr(null);
    } catch (e) { setMsg(e.message); }
    setRunning(false);
  }

  const cur = res?.out[sel];
  const t = cur ? thr ?? cur.m.threshold : 0;
  const c = cur ? confusion(cur.tes, cur.teY, t) : null;
  const r = c ? rates(c) : null;
  const asVersion = () => ({ ...cur.m, threshold: t, version: 'lab-' + Date.now().toString(36), trainedThrough: res.split });
  const metricsCsv = () => toCSV(res.out.map((o) => ({ model: o.m.name, roc_auc: o.metrics.auc.toFixed(4), pr_auc: o.metrics.ap.toFixed(4), precision: o.metrics.precision.toFixed(4), recall: o.metrics.recall.toFixed(4), f1: o.metrics.f1.toFixed(4), fpr: o.metrics.fpr.toFixed(5), recall_at_2pct_fpr: o.metrics.recallAtFpr2.toFixed(4), threshold: o.m.threshold.toFixed(4) })), ['model', 'roc_auc', 'pr_auc', 'precision', 'recall', 'f1', 'fpr', 'recall_at_2pct_fpr', 'threshold']);

  return (
    <>
      {msg && <div className="msg err">{msg}</div>}
      <Card title="Experiment setup" right={<button className="btn" onClick={run} disabled={running}>{running ? `Evolving… generation ${hist.length} of ${gens}` : 'Train and compare models'}</button>}>
        <div className="row">
          <label className="f">Train through period<select value={split} onChange={(e) => setSplit(e.target.value)}>{periods.map((p) => <option key={p}>{p}</option>)}</select></label>
          <label className="f">GA population<input type="number" min="10" max="120" value={pop} onChange={(e) => setPop(Math.max(10, Math.min(120, +e.target.value || 40)))} style={{ width: 110 }} /></label>
          <label className="f">Generations<input type="number" min="5" max="100" value={gens} onChange={(e) => setGens(Math.max(5, Math.min(100, +e.target.value || 25)))} style={{ width: 110 }} /></label>
          <label className="f">Random seed<input type="number" value={seed} onChange={(e) => setSeed(+e.target.value || 0)} style={{ width: 110 }} /></label>
        </div>
        <p className="note">Everything before the split is training data; everything after is held out. The GA, the logistic regression and every threshold see only the training period. Runs in your browser; a default run takes a few seconds.</p>
        {!!hist.length && <LineChart height={190} xMin={1} xMax={Math.max(2, gens)} yMin={Math.min(...hist.map((h) => h.mean)) * 0.95} yMax={Math.max(...hist.map((h) => h.best)) * 1.05} series={[{ name: 'Best fitness', color: '#0e7c86', points: hist.map((h) => [h.gen, h.best]) }, { name: 'Population mean', color: '#b97a0b', points: hist.map((h) => [h.gen, h.mean]) }]} xLabel="generation" yLabel="fitness" />}
      </Card>

      {res && (
        <>
          <div className="grid kpis">
            <Kpi label="Training rows" value={num(res.trainRows)} sub={`${res.trainFails} failures, through ${res.split}`} />
            <Kpi label="Test rows" value={num(res.testRows)} sub={`${res.testFails} failures (random guess PR-AUC ${(res.testFails / res.testRows).toFixed(3)})`} />
            <Kpi label="Best test PR-AUC" value={Math.max(...res.out.map((o) => o.metrics.ap)).toFixed(3)} sub={res.out.reduce((a, b) => (b.metrics.ap > a.metrics.ap ? b : a)).m.name} tone="ok" />
          </div>
          <Card title="Model comparison on the held-out period" right={<>
            <button className="btn ghost sm" onClick={() => download('lastspin_metrics.csv', metricsCsv(), 'text/csv')}>Metrics CSV</button>
            <button className="btn ghost sm" onClick={() => download('lastspin_report.md', buildReport(res, cur, t, c, r), 'text/markdown')}>Report (Markdown)</button>
          </>}>
            <div className="tablewrap"><table>
              <thead><tr><th className="l">Model</th><th>ROC-AUC</th><th>PR-AUC</th><th>Precision</th><th>Recall</th><th>F1</th><th>False alarm rate</th><th>Recall at 2% false alarms</th></tr></thead>
              <tbody>{res.out.map((o, k) => (
                <tr key={o.m.name} onClick={() => { setSel(k); setThr(null); }} style={{ cursor: 'pointer', background: k === sel ? 'var(--platter-l)' : undefined }}>
                  <td className="l"><span style={{ color: o.color, fontWeight: 700 }}>●</span> {o.m.name}</td>
                  <td>{o.metrics.auc.toFixed(3)}</td><td>{o.metrics.ap.toFixed(3)}</td><td>{pct(o.metrics.precision)}</td><td>{pct(o.metrics.recall)}</td><td>{o.metrics.f1.toFixed(3)}</td><td>{pct(o.metrics.fpr, 2)}</td><td>{pct(o.metrics.recallAtFpr2)}</td>
                </tr>))}</tbody>
            </table></div>
            <p className="note">Click a row to inspect that model below. Thresholds were picked by F1 on the training period.</p>
          </Card>
          <div className="grid c2">
            <Card title="ROC curve (test)"><LineChart diag xLabel="false alarm rate" yLabel="recall" series={res.out.map((o) => ({ name: o.m.name, color: o.color, points: o.roc }))} /></Card>
            <Card title="Precision-recall curve (test)"><LineChart xLabel="recall" yLabel="precision" series={res.out.map((o) => ({ name: o.m.name, color: o.color, points: o.pr }))} /></Card>
          </div>
          <div className="grid c2">
            <Card title={`Threshold explorer: ${cur.m.name}`} right={<>
              <button className="btn sm" onClick={() => { setModel(asVersion()); setMsg(''); }}>Use as live model</button>
              <button className="btn ghost sm" onClick={() => saveVersions([{ id: asVersion().version, name: cur.m.name, savedAt: new Date().toISOString(), split: res.split, ap: cur.metrics.ap, auc: cur.metrics.auc, model: asVersion() }, ...versions].slice(0, 20))}>Save version</button>
              <button className="btn ghost sm" onClick={() => download('lastspin_model.json', JSON.stringify({ ...asVersion(), metrics: { test: { ...cur.metrics, threshold: t } } }, null, 2), 'application/json')}>Model JSON</button>
            </>}>
              <label className="f">Threshold: {t.toFixed(3)}<input type="range" min="0.01" max="0.99" step="0.005" value={t} onChange={(e) => setThr(+e.target.value)} /></label>
              <div className="confusion" style={{ marginTop: 12 }}>
                <div className="h" /><div className="h">Predicted replace</div><div className="h">Predicted keep</div>
                <div className="h">Failed</div><div className="tp"><b>{c.tp}</b>caught</div><div className="fn"><b>{c.fn}</b>missed</div>
                <div className="h">Healthy</div><div className="fp"><b>{c.fp}</b>false alarms</div><div><b>{num(c.tn)}</b>correctly kept</div>
              </div>
              <p className="note">Precision {pct(r.precision)}, recall {pct(r.recall)}, F1 {r.f1.toFixed(3)}, false alarm rate {pct(r.fpr, 2)}. "Use as live model" updates Overview, Fleet, Queue and Predictor; to ship it in the API, download the JSON and replace <code>data/model.json</code>.</p>
            </Card>
            <Card title="What the GA learned">
              <div className="tablewrap" style={{ maxHeight: 340 }}><table>
                <thead><tr><th className="l">Signal</th><th>Used</th><th>Starts to matter</th><th>Fully bad</th><th>Weight</th></tr></thead>
                <tbody>{SIGNALS.map((s, j) => { const g = res.out[3].m.params; return (
                  <tr key={s.key} style={{ opacity: g.a[j] ? 1 : 0.45 }}><td className="l">{s.name}</td><td>{g.a[j] ? 'yes' : 'no'}</td><td>{invTx(s, g.lo[j]).toFixed(1)} {s.unit}</td><td>{invTx(s, g.hi[j]).toFixed(1)} {s.unit}</td><td>{g.w[j].toFixed(2)}</td></tr>); })}</tbody>
              </table></div>
              <h3 style={{ margin: '14px 0 8px', fontSize: 15 }}>Logistic regression weights (standardised)</h3>
              <Bars data={SIGNALS.map((s, j) => ({ label: s.name, value: Math.abs(res.out[2].m.w[j]), color: res.out[2].m.w[j] < 0 ? 'var(--bad)' : undefined }))} format={(v) => v.toFixed(2)} />
            </Card>
          </div>
        </>
      )}

      <Card title="Saved model versions" right={!!versions.length && <button className="btn ghost sm" onClick={() => saveVersions([])}>Clear all</button>}>
        {versions.length ? (
          <div className="tablewrap" style={{ maxHeight: 280 }}><table>
            <thead><tr><th className="l">Version</th><th className="l">Model</th><th>Trained through</th><th>PR-AUC</th><th>ROC-AUC</th><th>Saved</th><th /></tr></thead>
            <tbody>{versions.map((v) => (
              <tr key={v.id}><td className="l">{v.id}</td><td className="l">{v.name}</td><td>{v.split}</td><td>{v.ap.toFixed(3)}</td><td>{v.auc.toFixed(3)}</td><td>{v.savedAt.slice(0, 16).replace('T', ' ')}</td>
                <td><div className="row" style={{ justifyContent: 'flex-end' }}>
                  <button className="btn ghost sm" onClick={() => setModel(v.model)}>Use</button>
                  <button className="btn ghost sm" onClick={() => download(`lastspin_${v.id}.json`, JSON.stringify(v.model, null, 2), 'application/json')}>Download</button>
                  <button className="btn ghost sm" onClick={() => saveVersions(versions.filter((x) => x.id !== v.id))}>Delete</button></div></td></tr>))}</tbody>
          </table></div>
        ) : <p className="empty">No saved versions yet. Train models above, then choose Save version.</p>}
        <p className="note">Versions are stored in this browser only. Download the JSON to keep or commit a version.</p>
      </Card>
    </>
  );
}
