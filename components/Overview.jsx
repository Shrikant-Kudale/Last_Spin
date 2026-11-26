'use client';
import { useMemo } from 'react';
import { Card, Kpi } from './Ui.jsx';
import { Bars, GroupedBars } from './Charts.jsx';
import { summarize } from '../lib/metrics.js';
import { pct, num } from '../lib/format.js';

export default function Overview({ ctx }) {
  const { ds, scores, model, split, meta } = ctx;
  const d = useMemo(() => {
    const te = [], byP = {}, byM = {};
    ds.rows.forEach((r, i) => {
      const p = (byP[r.period] = byP[r.period] || { n: 0, f: 0 }); p.n++; p.f += ds.y[i];
      const m = (byM[r.model] = byM[r.model] || { n: 0, f: 0 }); m.n++; m.f += ds.y[i];
      if (r.period > split) te.push(i);
    });
    const test = te.length ? summarize(te.map((i) => scores[i]), te.map((i) => ds.y[i]), model.threshold) : null;
    const h0 = Array(10).fill(0), h1 = Array(10).fill(0);
    scores.forEach((s, i) => { (ds.y[i] ? h1 : h0)[Math.min(9, Math.floor(s * 10))]++; });
    return { test, byP, byM, h0, h1, fails: ds.y.reduce((a, b) => a + b, 0), nTest: te.length };
  }, [ds, scores, model, split]);
  const rate = d.fails / ds.n;
  const t = d.test;
  return (
    <>
      <div className="grid kpis">
        <Kpi label="Drive snapshots" value={num(ds.n)} sub={`${Object.keys(d.byP).length} periods, ${Object.keys(d.byM).length} drive models`} />
        <Kpi label="Failures in horizon" value={num(d.fails)} sub={`${pct(rate, 2)} of snapshots (${meta?.horizonDays || 30}-day window)`} tone="bad" />
        <Kpi label="Test PR-AUC" value={t ? t.ap.toFixed(3) : '–'} sub={t ? `random guessing scores ${t.prevalence.toFixed(3)}` : 'no test period in this split'} />
        <Kpi label="Test ROC-AUC" value={t ? t.auc.toFixed(3) : '–'} sub={`trained through ${split}`} />
        <Kpi label="Precision / recall at threshold" value={t ? `${pct(t.precision, 0)} / ${pct(t.recall, 0)}` : '–'} sub={t ? `${num(t.fp)} false alarms for ${num(t.tp)} catches` : ''} tone="ok" />
      </div>
      <div className="grid c2">
        <Card title="Risk score distribution">
          <GroupedBars labels={['0.0', '0.1', '0.2', '0.3', '0.4', '0.5', '0.6', '0.7', '0.8', '0.9']} series={[{ name: 'Healthy', color: '#0e7c86', values: d.h0 }, { name: 'Failed within horizon', color: '#d6452b', values: d.h1 }]} />
          <p className="note">Active model: {model.name}. A good score pushes red bars to the right while teal stays on the left.</p>
        </Card>
        <Card title="Failure rate by drive model">
          <Bars data={Object.entries(d.byM).map(([k, v]) => ({ label: k, value: v.f / v.n })).sort((a, b) => b.value - a.value)} format={(v) => pct(v, 2)} />
          <p className="note" style={{ marginBottom: 14 }}>Mixed fleets hide very different risk levels, which is why the replacement queue reports spares per model.</p>
          <h3 style={{ margin: '14px 0 8px' }}>Failure rate by period</h3>
          <Bars data={Object.entries(d.byP).sort().map(([k, v]) => ({ label: k, value: v.f / v.n }))} format={(v) => pct(v, 2)} />
        </Card>
      </div>
      <Card title="Workflow">
        <div className="flow">
          <div><b>Data</b>Backblaze daily SMART rows, or the bundled demo fleet</div>
          <div><b>Features</b>8 signals, log-scaled counts, 30-day trend</div>
          <div><b>Score</b>Fuzzy health score, tuned by a genetic algorithm</div>
          <div><b>Prove</b>Train on earlier periods, test on later ones</div>
          <div><b>Act</b>Replacement queue and spares by drive model</div>
          <div><b>Ship</b>Download model JSON, deploy API on Vercel</div>
        </div>
        {d.nTest === 0 && <p className="note">This split has no test period, so test metrics are hidden. Choose an earlier split in the Model lab.</p>}
      </Card>
    </>
  );
}
