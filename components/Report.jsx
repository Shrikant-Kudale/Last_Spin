'use client';
import { useMemo, useState } from 'react';
import { Card, Kpi } from './Ui.jsx';
import { reasons, bandOf } from '../lib/scoring.js';
import { buildPdf } from '../lib/pdf.js';
import { download, toCSV, pct } from '../lib/format.js';

export default function Report({ ctx }) {
  const { ds, scores, model, meta, stats: s, report, periods } = ctx;
  const [sec, setSec] = useState({ life: true, reliability: true, queue: true, quality: true, notes: true });
  const [period, setPeriod] = useState(periods[periods.length - 1]), [top, setTop] = useState(25), [busy, setBusy] = useState(false), [msg, setMsg] = useState('');
  const queue = useMemo(() => {
    const ix = [];
    ds.rows.forEach((r, i) => { if (r.period === period && bandOf(model, scores[i]) === 'Replace') ix.push(i); });
    ix.sort((a, b) => scores[b] - scores[a]);
    return ix.slice(0, top).map((i) => ({ serial: ds.rows[i].id, model: ds.rows[i].model, risk: scores[i].toFixed(3), why: reasons(model, ds.rows[i]).slice(0, 3).map((r) => `${r.name} ${r.value}`).join('; ') || 'combined mild signals' }));
  }, [ds, scores, model, period, top]);

  async function pdf() {
    setBusy(true); setMsg('');
    try { (await buildPdf({ meta, stats: s, model, report, queue, period, sections: sec })).save('lastspin_report.pdf'); }
    catch (e) { setMsg('PDF failed: ' + e.message); }
    setBusy(false);
  }
  const csvs = [
    ['Reliability ranking', 'lastspin_reliability.csv', () => toCSV(s.byModel.map((m, i) => ({ rank: i + 1, drive_model: m.name, maker: m.mfr, drives: m.n, failures: m.fails, afr: m.afr.toFixed(5), afr_low: m.lo.toFixed(5), afr_high: m.hi.toFixed(5), avg_age_years: m.avgYears.toFixed(2), drive_years: m.years.toFixed(1), mean_risk: m.meanRisk.toFixed(4), in_replace_band: m.replace })), ['rank', 'drive_model', 'maker', 'drives', 'failures', 'afr', 'afr_low', 'afr_high', 'avg_age_years', 'drive_years', 'mean_risk', 'in_replace_band'])],
    ['Maker summary', 'lastspin_makers.csv', () => toCSV(s.byMfr.map((m) => ({ maker: m.name, drives: m.n, failures: m.fails, afr: m.afr.toFixed(5), avg_age_years: m.avgYears.toFixed(2) })), ['maker', 'drives', 'failures', 'afr', 'avg_age_years'])],
    ['Age profile', 'lastspin_age_profile.csv', () => toCSV(s.ages.map((a) => ({ age_years: a.label, drives: a.n, failures: a.fails, afr: a.afr.toFixed(5) })), ['age_years', 'drives', 'failures', 'afr'])],
    [`Replacement queue (${period})`, `lastspin_queue_${period}.csv`, () => toCSV(queue.map((q, i) => ({ rank: i + 1, ...q })), ['rank', 'serial', 'model', 'risk', 'why'])],
  ];
  const names = { life: 'Fleet life and age curve', reliability: 'Reliability ranking by drive model', queue: 'Replacement queue', quality: 'Dataset checks', notes: 'Method notes' };
  return (
    <>
      <div className="grid kpis">
        <Kpi label="Report covers" value={s.n.toLocaleString('en-US')} sub={`snapshots from ${meta?.name || 'dataset'}`} />
        <Kpi label="Drive models ranked" value={s.byModel.length} sub="by estimated yearly failure rate" />
        <Kpi label="Replace-band drives" value={s.bands.Replace.toLocaleString('en-US')} sub={`${pct(s.bands.Replace / s.n, 1)} of snapshots`} tone="bad" />
      </div>
      <div className="grid c2" style={{ alignItems: 'start' }}>
        <Card title="PDF report" right={<button className="btn" onClick={pdf} disabled={busy}>{busy ? 'Building…' : 'Download PDF'}</button>}>
          <p className="note" style={{ marginTop: 0 }}>The summary is always included. Tick what else to add:</p>
          {Object.keys(sec).map((k) => (
            <label key={k} className="check"><input type="checkbox" checked={sec[k]} onChange={() => setSec({ ...sec, [k]: !sec[k] })} /><span>{names[k]}</span></label>
          ))}
          <div className="row" style={{ marginTop: 10 }}>
            <label className="f">Queue period<select value={period} onChange={(e) => setPeriod(e.target.value)}>{periods.map((p) => <option key={p}>{p}</option>)}</select></label>
            <label className="f">Drives in queue<input type="number" min="5" max="100" value={top} onChange={(e) => setTop(Math.max(5, Math.min(100, +e.target.value || 25)))} style={{ width: 100 }} /></label>
          </div>
          {msg && <div className="msg err" style={{ marginTop: 12 }}>{msg}</div>}
        </Card>
        <Card title="CSV exports">
          <div className="grid" style={{ gap: 10 }}>
            {csvs.map(([label, file, make]) => (
              <div key={file} className="row" style={{ justifyContent: 'space-between' }}><span>{label}</span><button className="btn ghost sm" onClick={() => download(file, make(), 'text/csv')}>Download CSV</button></div>
            ))}
          </div>
          <p className="note">The full scored fleet and the model comparison have their own downloads in Fleet explorer and Model lab.</p>
        </Card>
      </div>
    </>
  );
}
