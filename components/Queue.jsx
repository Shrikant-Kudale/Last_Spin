'use client';
import { useMemo, useState } from 'react';
import { Card, Kpi, Chip } from './Ui.jsx';
import Checklist from './Checklist.jsx';
import { Bars } from './Charts.jsx';
import { reasons } from '../lib/scoring.js';
import { CHECKLISTS } from '../lib/content.js';
import { download, toCSV, money, num, pct } from '../lib/format.js';

export default function Queue({ ctx }) {
  const { ds, scores, model, periods } = ctx;
  const [per, setPer] = useState(periods[periods.length - 1]);
  const [cap, setCap] = useState(40), [thr, setThr] = useState(null);
  const [surprise, setSurprise] = useState(1500), [planned, setPlanned] = useState(250), [buf, setBuf] = useState(15);
  const t = thr ?? model.threshold;
  const q = useMemo(() => {
    const inP = [];
    ds.rows.forEach((r, i) => { if (r.period === per) inP.push(i); });
    const flagged = inP.filter((i) => scores[i] >= t).sort((a, b) => scores[b] - scores[a]);
    const queue = flagged.slice(0, cap);
    const tp = queue.filter((i) => ds.y[i]).length, fp = queue.length - tp;
    const fails = inP.filter((i) => ds.y[i]).length, fn = fails - tp;
    const base = fails * surprise, withM = (tp + fp) * planned + fn * surprise;
    const spares = {};
    queue.forEach((i) => { spares[ds.rows[i].model] = (spares[ds.rows[i].model] || 0) + 1; });
    return { n: inP.length, flagged: flagged.length, queue, tp, fp, fn, fails, base, withM, spares: Object.entries(spares).map(([m, c]) => ({ model: m, queued: c, spares: Math.ceil(c * (1 + buf / 100)) })).sort((a, b) => b.queued - a.queued) };
  }, [ds, scores, per, t, cap, surprise, planned, buf]);
  const rowsOut = q.queue.map((i, k) => ({ rank: k + 1, serial: ds.rows[i].id, drive_model: ds.rows[i].model, risk: scores[i].toFixed(4), top_reasons: reasons(model, ds.rows[i]).slice(0, 3).map((r) => `${r.name}=${r.value}`).join('; '), recorded_outcome: ds.y[i] ? 'failed' : 'ok' }));
  const save = q.base - q.withM;
  return (
    <>
      <div className="grid kpis">
        <Kpi label="Drives in period" value={num(q.n)} sub={`${num(q.flagged)} above threshold ${t.toFixed(2)}`} />
        <Kpi label="Queue size" value={num(q.queue.length)} sub={`capped at ${cap} replacements`} />
        <Kpi label="Failures caught" value={`${q.tp} of ${q.fails}`} sub={`${pct(q.fails ? q.tp / q.fails : 0, 0)} of failures; ${q.fp} healthy drives replaced`} tone="ok" />
        <Kpi label="Estimated saving" value={money(save)} sub={`${money(q.base)} without model, ${money(q.withM)} with`} tone={save >= 0 ? 'ok' : 'bad'} />
      </div>
      <div className="grid c21">
        <Card title="Replacement queue" right={<button className="btn sm" disabled={!q.queue.length} onClick={() => download(`lastspin_queue_${per}.csv`, toCSV(rowsOut, ['rank', 'serial', 'drive_model', 'risk', 'top_reasons', 'recorded_outcome']), 'text/csv')}>Download queue CSV</button>}>
          <div className="row" style={{ marginBottom: 12 }}>
            <label className="f">Snapshot period<select value={per} onChange={(e) => setPer(e.target.value)}>{periods.map((p) => <option key={p}>{p}</option>)}</select></label>
            <label className="f">Max replacements<input type="number" min="1" max="500" value={cap} onChange={(e) => setCap(Math.max(1, +e.target.value || 1))} style={{ width: 110 }} /></label>
            <label className="f" style={{ minWidth: 180 }}>Risk threshold: {t.toFixed(2)}<input type="range" min="0.05" max="0.99" step="0.01" value={t} onChange={(e) => setThr(+e.target.value)} /></label>
            <button className="btn ghost sm" onClick={() => setThr(null)}>Use model threshold</button>
          </div>
          <div className="tablewrap" style={{ maxHeight: 460 }}>
            <table>
              <thead><tr><th>#</th><th className="l">Serial</th><th className="l">Drive model</th><th>Risk</th><th className="l">Why</th><th>Recorded outcome</th></tr></thead>
              <tbody>
                {q.queue.map((i, k) => (
                  <tr key={i}><td>{k + 1}</td><td className="l">{ds.rows[i].id}</td><td className="l">{ds.rows[i].model}</td><td>{scores[i].toFixed(2)}</td>
                    <td className="l">{reasons(model, ds.rows[i]).slice(0, 2).map((r) => `${r.name} ${r.value}`).join(', ') || 'combined mild signals'}</td>
                    <td>{ds.y[i] ? <Chip tone="ok">Failed (caught)</Chip> : <Chip tone="warn">Healthy (false alarm)</Chip>}</td></tr>
                ))}
                {!q.queue.length && <tr><td colSpan="6" className="empty">No drive reaches this threshold in {per}. Lower the threshold to build a queue.</td></tr>}
              </tbody>
            </table>
          </div>
          <p className="note">Outcome comes from recorded history. In live use it is unknown; the queue is simply the highest-risk drives.</p>
        </Card>
        <div>
          <Card title="Cost assumptions">
            <div className="row">
              <label className="f">Surprise failure ($)<input type="number" min="0" value={surprise} onChange={(e) => setSurprise(+e.target.value || 0)} style={{ width: 120 }} /></label>
              <label className="f">Planned swap ($)<input type="number" min="0" value={planned} onChange={(e) => setPlanned(+e.target.value || 0)} style={{ width: 120 }} /></label>
              <label className="f">Spares buffer (%)<input type="number" min="0" max="100" value={buf} onChange={(e) => setBuf(+e.target.value || 0)} style={{ width: 120 }} /></label>
            </div>
            <p className="note">Surprise failure covers downtime, rebuild and rush shipping. Defaults are placeholders: use your own numbers.</p>
          </Card>
          <Card title="Spares needed by drive model" right={<button className="btn ghost sm" disabled={!q.spares.length} onClick={() => download(`lastspin_spares_${per}.csv`, toCSV(q.spares, ['model', 'queued', 'spares']), 'text/csv')}>Download CSV</button>}>
            {q.spares.length ? <Bars data={q.spares.map((s) => ({ label: s.model, value: s.spares }))} /> : <p className="empty">Nothing queued.</p>}
          </Card>
          <Card title="Replacement runbook"><Checklist list={CHECKLISTS.find((c) => c.id === 'ops')} /></Card>
        </div>
      </div>
    </>
  );
}
