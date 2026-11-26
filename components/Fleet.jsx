'use client';
import { useMemo, useState } from 'react';
import { Card, Chip, Meter, bandTone } from './Ui.jsx';
import DataReport from './DataReport.jsx';
import HardDrive from './HardDrive.jsx';
import { bandOf, reasons } from '../lib/scoring.js';
import { toRows, rowsFromCsv } from '../lib/dataset.js';
import { stageOf } from '../lib/fleet.js';
import { SIGNALS } from '../lib/signals.js';
import { download, toCSV, num } from '../lib/format.js';

const PAGE = 25;
export default function Fleet({ ctx }) {
  const { ds, scores, model, periods, loadData, reloadDemo, meta, report } = ctx;
  const [q, setQ] = useState(''), [per, setPer] = useState('all'), [mod, setMod] = useState('all'), [band, setBand] = useState('all'), [sort, setSort] = useState('risk'), [page, setPage] = useState(0), [note, setNote] = useState(''), [sel, setSel] = useState(null);
  const [ai, setAi] = useState(null), [busy, setBusy] = useState(false);
  const models = useMemo(() => [...new Set(ds.rows.map((r) => r.model))].sort(), [ds]);
  const idx = useMemo(() => {
    const a = [];
    ds.rows.forEach((r, i) => {
      if (per !== 'all' && r.period !== per) return;
      if (mod !== 'all' && r.model !== mod) return;
      if (band !== 'all' && bandOf(model, scores[i]) !== band) return;
      if (q && !r.id.toLowerCase().includes(q.toLowerCase())) return;
      a.push(i);
    });
    if (sort === 'risk') a.sort((x, y) => scores[y] - scores[x]);
    else if (sort === 'hours') a.sort((x, y) => ds.rows[y].hours - ds.rows[x].hours);
    return a;
  }, [ds, scores, model, q, per, mod, band, sort]);
  const pages = Math.max(1, Math.ceil(idx.length / PAGE)), cur = Math.min(page, pages - 1);
  const view = idx.slice(cur * PAGE, cur * PAGE + PAGE);
  const cols = ['id', 'model', 'period', 'hours', 'age_years', 's5', 's187', 's188', 's197', 's198', 'd197', 'temp', 'risk', 'band', 'y'];
  const rowsOut = () => idx.map((i) => ({ ...ds.rows[i], age_years: (ds.rows[i].hours / 8760).toFixed(2), risk: scores[i].toFixed(4), band: bandOf(model, scores[i]) }));

  async function onFile(e) {
    const f = e.target.files?.[0];
    if (!f) return;
    try {
      const text = await f.text();
      let rows, info;
      if (f.name.toLowerCase().endsWith('.json')) { const j = JSON.parse(text); rows = toRows(j); info = { format: 'json', matched: j.columns || [], name: f.name, horizonDays: j.meta?.horizonDays }; }
      else { const r = rowsFromCsv(text); rows = r.rows; info = { format: 'csv', matched: r.matched, skipped: r.skipped, name: f.name }; }
      if (!rows.length) throw new Error('no data rows found');
      loadData(rows, info);
      setPage(0); setSel(null); setNote('');
    } catch (err) { setNote('Could not read that file: ' + err.message + '. Use Backblaze CSV columns or the fleet.json format.'); }
    e.target.value = '';
  }
  async function explain(i) {
    setBusy(true); setAi(null);
    try {
      const why = reasons(model, ds.rows[i]).slice(0, 4);
      const res = await fetch('/api/explain', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ risk: scores[i], band: bandOf(model, scores[i]), reasons: why, modelName: model.name }) });
      if (!res.ok) throw new Error(String(res.status));
      setAi(await res.json());
    } catch { setAi({ text: 'Could not reach the explanation service. The score is unaffected.', provider: 'none' }); }
    setBusy(false);
  }
  const r = sel != null ? ds.rows[sel] : null;

  return (
    <>
      <Card title="Data source" right={<>
        <label className="btn sm" style={{ cursor: 'pointer' }}>Upload CSV or JSON<input type="file" accept=".csv,.json" onChange={onFile} hidden /></label>
        <button className="btn ghost sm" onClick={reloadDemo}>Reset to demo fleet</button>
      </>}>
        <p>Backblaze CSV columns used: serial_number, model, date, smart_5_raw, smart_187_raw, smart_188_raw, smart_197_raw, smart_198_raw, smart_9_raw, smart_194_raw, failure. Files are read in your browser and never uploaded. After loading you get a full report below showing what was found and how each feature was filled.</p>
        {note && <div className="msg err" style={{ marginTop: 10, marginBottom: 0 }}>{note}</div>}
      </Card>
      <DataReport report={report} />
      {r && (
        <Card title={`Drive detail: ${r.id}`} right={<button className="btn ghost sm" onClick={() => { setSel(null); setAi(null); }}>Close</button>}>
          <div className="row" style={{ alignItems: 'flex-start', gap: 24 }}>
            <HardDrive risk={scores[sel]} size={140} label={r.id} />
            <div style={{ flex: 1, minWidth: 260 }}>
              <div className="row"><Chip tone={bandTone[bandOf(model, scores[sel])]}>{bandOf(model, scores[sel])}</Chip><span>Health {Math.round((1 - scores[sel]) * 100)} out of 100, risk {scores[sel].toFixed(3)}</span></div>
              <p className="note">{r.model} | {r.period} | age {(r.hours / 8760).toFixed(1)} years ({stageOf(r.hours).label}) | {r.y ? 'recorded: failed within horizon' : 'recorded: no failure in horizon'}</p>
              <div className="tablewrap" style={{ maxHeight: 210, marginTop: 8 }}><table>
                <thead><tr><th className="l">Signal</th><th>Value</th><th>Contribution</th></tr></thead>
                <tbody>{SIGNALS.map((s) => { const c = reasons(model, r).find((x) => x.key === s.key); return <tr key={s.key}><td className="l">{s.name}</td><td>{num(r[s.key])} {s.unit}</td><td>{c ? c.contrib.toFixed(2) : '–'}</td></tr>; })}</tbody>
              </table></div>
            </div>
            <div style={{ flex: 1, minWidth: 240 }}>
              <button className="btn sm" onClick={() => explain(sel)} disabled={busy}>{busy ? 'Writing…' : 'Explain this drive'}</button>
              {ai && <><div className="explain" style={{ marginTop: 10 }}>{ai.text}</div><p className="note">Written by: {ai.provider}</p></>}
            </div>
          </div>
        </Card>
      )}
      <Card title={`Fleet explorer (${num(idx.length)} drives)`} right={<button className="btn sm" onClick={() => download('lastspin_scored_fleet.csv', toCSV(rowsOut(), cols), 'text/csv')}>Download CSV</button>}>
        <div className="row" style={{ marginBottom: 12 }}>
          <label className="f">Search serial<input type="search" value={q} onChange={(e) => { setQ(e.target.value); setPage(0); }} placeholder="ZA00A1" /></label>
          <label className="f">Period<select value={per} onChange={(e) => { setPer(e.target.value); setPage(0); }}><option value="all">All</option>{periods.map((p) => <option key={p}>{p}</option>)}</select></label>
          <label className="f">Drive model<select value={mod} onChange={(e) => { setMod(e.target.value); setPage(0); }}><option value="all">All</option>{models.map((p) => <option key={p}>{p}</option>)}</select></label>
          <label className="f">Band<select value={band} onChange={(e) => { setBand(e.target.value); setPage(0); }}><option value="all">All</option><option>Replace</option><option>Watch</option><option>Healthy</option></select></label>
          <label className="f">Sort by<select value={sort} onChange={(e) => setSort(e.target.value)}><option value="risk">Risk, high first</option><option value="hours">Age, old first</option><option value="none">Dataset order</option></select></label>
        </div>
        <div className="tablewrap">
          <table>
            <thead><tr><th>Serial</th><th className="l">Drive model</th><th>Period</th><th>Age (yrs)</th><th>S5</th><th>S187</th><th>S197</th><th>S198</th><th>Temp</th><th className="l">Risk</th><th>Band</th><th>Outcome</th></tr></thead>
            <tbody>
              {view.map((i) => {
                const d = ds.rows[i], b = bandOf(model, scores[i]);
                return (
                  <tr key={i} className="click" onClick={() => { setSel(i); setAi(null); window.scrollTo({ top: 0, behavior: 'smooth' }); }} title="Click for drive detail">
                    <td className="l">{d.id}</td><td className="l">{d.model}</td><td>{d.period}</td><td>{(d.hours / 8760).toFixed(1)}</td><td>{d.s5}</td><td>{d.s187}</td><td>{d.s197}</td><td>{d.s198}</td><td>{d.temp}°</td>
                    <td className="l" style={{ minWidth: 130 }}><div className="row" style={{ gap: 8, flexWrap: 'nowrap' }}><Meter value={scores[i]} tone={bandTone[b] === 'ok' ? '' : bandTone[b]} /><span>{scores[i].toFixed(2)}</span></div></td>
                    <td><Chip tone={bandTone[b]}>{b}</Chip></td>
                    <td>{ds.y[i] ? <Chip tone="bad">Failed</Chip> : <span style={{ color: 'var(--steel)' }}>OK</span>}</td>
                  </tr>
                );
              })}
              {!view.length && <tr><td colSpan="12" className="empty">No drives match these filters. Clear the search or choose All.</td></tr>}
            </tbody>
          </table>
        </div>
        <div className="row" style={{ marginTop: 12, justifyContent: 'space-between' }}>
          <span className="note" style={{ margin: 0 }}>Click any row for drive detail. Outcome is the recorded result inside the horizon (replay).</span>
          <div className="row"><button className="btn ghost sm" disabled={cur === 0} onClick={() => setPage(cur - 1)}>Previous</button><span>Page {cur + 1} of {pages}</span><button className="btn ghost sm" disabled={cur >= pages - 1} onClick={() => setPage(cur + 1)}>Next</button></div>
        </div>
      </Card>
    </>
  );
}
