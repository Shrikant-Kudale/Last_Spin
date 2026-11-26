'use client';
import { Card, Chip } from './Ui.jsx';
import { download, toCSV, pct, num } from '../lib/format.js';

const MARK = { ok: '✓', warn: '!', error: '✕' };
const TITLE = { ok: 'Dataset loaded properly', warn: 'Dataset loaded, with warnings', error: 'Dataset has problems' };

export default function DataReport({ report }) {
  if (!report) return null;
  const csv = () => download('lastspin_data_report.csv', toCSV(report.signals.map((s) => ({ signal: s.name, smart: s.smart, found: s.found ? 'yes' : 'no', source: s.source, nonzero_share: s.nonzero.toFixed(4), min: s.min, median: s.median, max: s.max })), ['signal', 'smart', 'found', 'source', 'nonzero_share', 'min', 'median', 'max']), 'text/csv');
  return (
    <Card title="Dataset report" right={<><Chip tone={report.overall === 'ok' ? 'ok' : report.overall === 'warn' ? 'warn' : 'bad'}>{TITLE[report.overall]}</Chip><button className="btn ghost sm" onClick={csv}>Download report CSV</button></>}>
      <p>
        <b>{report.name}</b> ({report.format === 'csv' ? 'CSV upload' : report.format === 'json' ? 'JSON upload' : 'bundled demo'}): {num(report.n)} rows, {num(report.unique)} unique drives,
        {' '}{report.models.length} drive model{report.models.length === 1 ? '' : 's'}, {report.periods.length} period{report.periods.length === 1 ? '' : 's'}, {num(report.failures)} failures.
      </p>
      <div className="grid c2" style={{ marginTop: 14 }}>
        <div>
          <h3 style={{ fontSize: 15, marginBottom: 8 }}>What was checked</h3>
          <ul className="checks">
            {report.checks.map((c) => (
              <li key={c.label}><span className={'mk ' + c.status}>{MARK[c.status]}</span><b>{c.label}</b><small>{c.detail}</small></li>
            ))}
          </ul>
        </div>
        <div>
          <h3 style={{ fontSize: 15, marginBottom: 8 }}>How each feature was filled</h3>
          <div className="tablewrap" style={{ maxHeight: 300 }}><table>
            <thead><tr><th className="l">Feature</th><th className="l">Source column</th><th>Non-zero</th><th>Median</th><th>Max</th></tr></thead>
            <tbody>{report.signals.map((s) => (
              <tr key={s.key} style={{ opacity: s.found ? 1 : 0.55 }}><td className="l">{s.name}</td><td className="l">{s.source}</td><td>{pct(s.nonzero, 1)}</td><td>{num(s.median)}</td><td>{num(s.max)}</td></tr>
            ))}</tbody>
          </table></div>
        </div>
      </div>
      <h3 style={{ fontSize: 15, margin: '16px 0 8px' }}>First 5 rows as the app reads them</h3>
      <div className="tablewrap" style={{ maxHeight: 220 }}><table>
        <thead><tr><th className="l">Serial</th><th className="l">Drive model</th><th>Period</th><th>Hours</th><th>S5</th><th>S187</th><th>S188</th><th>S197</th><th>S198</th><th>Temp</th><th>Failed</th></tr></thead>
        <tbody>{report.preview.map((r, i) => (
          <tr key={i}><td className="l">{r.id}</td><td className="l">{r.model}</td><td>{r.period}</td><td>{num(r.hours)}</td><td>{r.s5}</td><td>{r.s187}</td><td>{r.s188}</td><td>{r.s197}</td><td>{r.s198}</td><td>{r.temp}</td><td>{r.y ? 'yes' : 'no'}</td></tr>
        ))}</tbody>
      </table></div>
    </Card>
  );
}
