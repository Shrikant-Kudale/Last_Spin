'use client';
import { useMemo, useState } from 'react';
import { Card, Chip, Meter, bandTone } from './Ui.jsx';
import { bandOf } from '../lib/scoring.js';
import { toRows, rowsFromCsv } from '../lib/dataset.js';
import { download, toCSV, num } from '../lib/format.js';

const PAGE = 25;
export default function Fleet({ ctx }) {
  const { ds, scores, model, periods, loadData, reloadDemo, meta } = ctx;
  const [q, setQ] = useState(''), [per, setPer] = useState('all'), [mod, setMod] = useState('all'), [band, setBand] = useState('all'), [sort, setSort] = useState('risk'), [page, setPage] = useState(0), [note, setNote] = useState('');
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
  const rowsOut = () => idx.map((i) => ({ ...ds.rows[i], risk: scores[i].toFixed(4), band: bandOf(model, scores[i]) }));
  const cols = ['id', 'model', 'period', 'hours', 's5', 's187', 's188', 's197', 's198', 'd197', 'temp', 'risk', 'band', 'y'];

  async function onFile(e) {
    const f = e.target.files?.[0];
    if (!f) return;
    try {
      const text = await f.text();
      let rows, extra = {};
      if (f.name.toLowerCase().endsWith('.json')) { const j = JSON.parse(text); rows = toRows(j); extra = j.meta || {}; }
      else { const r = rowsFromCsv(text); rows = r.rows; extra = { matched: r.matched }; }
      if (!rows.length) throw new Error('no rows found');
      loadData(rows, { ...extra, name: f.name, synthetic: false, horizonDays: extra.horizonDays || 30 });
      setNote(`Loaded ${num(rows.length)} rows from ${f.name}.${rows.some((r) => r.y) ? '' : ' No failures found, so accuracy metrics will be empty; add a "failure" column to evaluate.'}`);
      setPage(0);
    } catch (err) { setNote('Could not read that file: ' + err.message + '. Use Backblaze CSV columns or the fleet.json format.'); }
    e.target.value = '';
  }

  return (
    <>
      <Card title="Data source" right={<>
        <label className="btn ghost sm" style={{ cursor: 'pointer' }}>Upload CSV or JSON<input type="file" accept=".csv,.json" onChange={onFile} hidden /></label>
        <button className="btn ghost sm" onClick={reloadDemo}>Reset to demo fleet</button>
      </>}>
        <p><b>{meta?.name || 'Dataset'}</b>{meta?.synthetic ? ' (synthetic, shaped like Backblaze data)' : ''}. Backblaze CSV columns used: serial_number, model, date, smart_5_raw, smart_187_raw, smart_188_raw, smart_197_raw, smart_198_raw, smart_9_raw, smart_194_raw, failure. Files are read in your browser and never uploaded.</p>
        {note && <p className="note">{note}</p>}
      </Card>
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
            <thead><tr><th>Serial</th><th className="l">Drive model</th><th>Period</th><th>Hours</th><th>S5</th><th>S187</th><th>S197</th><th>S198</th><th>Temp</th><th className="l">Risk</th><th>Band</th><th>Outcome</th></tr></thead>
            <tbody>
              {view.map((i) => {
                const r = ds.rows[i], b = bandOf(model, scores[i]);
                return (
                  <tr key={i}>
                    <td className="l">{r.id}</td><td className="l">{r.model}</td><td>{r.period}</td><td>{num(r.hours)}</td><td>{r.s5}</td><td>{r.s187}</td><td>{r.s197}</td><td>{r.s198}</td><td>{r.temp}°</td>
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
          <span className="note" style={{ margin: 0 }}>Outcome is the recorded result inside the horizon (replay).</span>
          <div className="row"><button className="btn ghost sm" disabled={cur === 0} onClick={() => setPage(cur - 1)}>Previous</button><span>Page {cur + 1} of {pages}</span><button className="btn ghost sm" disabled={cur >= pages - 1} onClick={() => setPage(cur + 1)}>Next</button></div>
        </div>
      </Card>
    </>
  );
}
