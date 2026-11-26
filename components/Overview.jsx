'use client';
import { useMemo } from 'react';
import { Card, Kpi } from './Ui.jsx';
import HardDrive from './HardDrive.jsx';
import { Bars, GroupedBars, Donut, PALETTE } from './Charts.jsx';
import { summarize } from '../lib/metrics.js';
import { pct, num } from '../lib/format.js';

export default function Overview({ ctx }) {
  const { ds, scores, model, split, meta, stats: s } = ctx;
  const d = useMemo(() => {
    const te = [];
    ds.rows.forEach((r, i) => { if (r.period > split) te.push(i); });
    const test = te.length ? summarize(te.map((i) => scores[i]), te.map((i) => ds.y[i]), model.threshold) : null;
    const h0 = Array(10).fill(0), h1 = Array(10).fill(0);
    scores.forEach((v, i) => { (ds.y[i] ? h1 : h0)[Math.min(9, Math.floor(v * 10))]++; });
    return { test, h0, h1 };
  }, [ds, scores, model, split]);
  const inflated = !!meta?.synthetic || (meta?.healthySample && meta.healthySample < 1);
  const t = d.test, health = Math.round((1 - s.meanRisk) * 100);
  const best = s.byModel.filter((m) => m.n >= 30)[0];
  return (
    <>
      <section className="card hero">
        <div>
          <h2>{num(s.totalYears)} drive-years of spinning, and {num(s.bands.Replace)} drives due for replacement</h2>
          <p>{num(s.n)} drive snapshots across {s.byModel.length} drive models. The average drive is {s.avgYears.toFixed(1)} years old, and the fleet scores {health} out of 100 on health. {best ? `${best.name} currently has the lowest failure rate (${pct(best.afr, 2)} a year).` : ''}</p>
          <div className="tiles">
            <div className="tile"><b>{health}</b><span>fleet health score</span></div>
            <div className="tile"><b>{pct(s.afr, 2)}</b><span>{inflated ? 'yearly failure rate (enriched data)' : 'est. yearly failure rate'}</span></div>
            <div className="tile"><b>{s.avgYears.toFixed(1)} yrs</b><span>average drive age</span></div>
            <div className="tile"><b>{pct(s.share4, 0)}</b><span>drives 4+ years old</span></div>
          </div>
        </div>
        <div className="herodrive">
          <HardDrive risk={Math.min(1, s.meanRisk * 2.5)} size={230} label={`${health}/100`} />
          <small>Spin speed follows fleet health: the sicker the fleet, the slower the platter turns.</small>
        </div>
      </section>
      <div className="grid kpis">
        <Kpi label="Drive snapshots" value={num(s.n)} sub={`${s.byMfr.length} makers, ${s.byModel.length} models`} />
        <Kpi label="Failures in horizon" value={num(s.fails)} sub={`${pct(s.rate, 2)} of snapshots (${s.horizon}-day window)`} tone="bad" />
        <Kpi label="Test PR-AUC" value={t ? t.ap.toFixed(3) : '–'} sub={t ? `random guessing scores ${t.prevalence.toFixed(3)}` : 'no test period in this split'} />
        <Kpi label="Test ROC-AUC" value={t ? t.auc.toFixed(3) : '–'} sub={`trained through ${split}`} />
        <Kpi label="Precision / recall" value={t ? `${pct(t.precision, 0)} / ${pct(t.recall, 0)}` : '–'} sub={t ? `${num(t.fp)} false alarms for ${num(t.tp)} catches` : ''} tone="ok" />
      </div>
      <div className="grid c3">
        <Card title="Health bands">
          <Donut center={num(s.n)} sub="drives" data={[{ label: 'Healthy', value: s.bands.Healthy, color: 'var(--ok)' }, { label: 'Watch', value: s.bands.Watch, color: 'var(--warn)' }, { label: 'Replace', value: s.bands.Replace, color: 'var(--bad)' }]} />
        </Card>
        <Card title="Drive models in the fleet">
          <Donut center={s.byModel.length} sub="models" data={[...s.byModel].sort((a, b) => b.n - a.n).slice(0, 6).map((m, i) => ({ label: m.name, value: m.n, color: PALETTE[i % 6] }))} />
        </Card>
        <Card title="Disk makers">
          <Donut center={s.byMfr.length} sub="makers" data={[...s.byMfr].sort((a, b) => b.n - a.n).map((m, i) => ({ label: m.name, value: m.n, color: PALETTE[i % 6] }))} />
        </Card>
      </div>
      <div className="grid c2" style={{ marginTop: 16 }}>
        <Card title="Risk score distribution">
          <GroupedBars labels={['0.0', '0.1', '0.2', '0.3', '0.4', '0.5', '0.6', '0.7', '0.8', '0.9']} series={[{ name: 'Healthy', color: 'var(--c1)', values: d.h0 }, { name: 'Failed within horizon', color: 'var(--bad)', values: d.h1 }]} />
          <p className="note">Active model: {model.name}. A good score pushes red bars to the right while teal stays on the left.</p>
        </Card>
        <Card title="Yearly failure rate by drive model">
          <Bars data={[...s.byModel].reverse().map((m) => ({ label: m.name, value: m.afr, color: m.afr > s.afr * 1.5 ? 'var(--bad)' : undefined }))} format={(v) => pct(v, 2)} />
          <p className="note">Annualised from the {s.horizon}-day label. Open Fleet life for intervals and the age curve; ask the AI which models are most reliable.{inflated ? ' This dataset is enriched with failures (synthetic or sampled), so absolute rates are far above a real fleet; compare models, not levels.' : ''}</p>
        </Card>
      </div>
      <Card title="Workflow">
        <div className="flow">
          <div><b>Data</b>Backblaze daily SMART rows, or the bundled demo fleet</div>
          <div><b>Features</b>8 signals, log-scaled counts, 30-day trend</div>
          <div><b>Score</b>Fuzzy health score, tuned by a genetic algorithm</div>
          <div><b>Prove</b>Train on earlier periods, test on later ones</div>
          <div><b>Act</b>Replacement queue and spares by drive model</div>
          <div><b>Report</b>PDF and CSV exports, AI answers about the fleet</div>
        </div>
      </Card>
    </>
  );
}
