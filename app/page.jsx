'use client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import baseModel from '../data/model.json';
import { toRows, buildDataset, periodsOf, inspect } from '../lib/dataset.js';
import { scoreAll } from '../lib/scoring.js';
import { fleetStats } from '../lib/fleet.js';
import Icon from '../components/Icon.jsx';
import Overview from '../components/Overview.jsx';
import Life from '../components/Life.jsx';
import Fleet from '../components/Fleet.jsx';
import Queue from '../components/Queue.jsx';
import Lab from '../components/Lab.jsx';
import Predictor from '../components/Predictor.jsx';
import Ask from '../components/Ask.jsx';
import Report from '../components/Report.jsx';
import Learn from '../components/Learn.jsx';
import Guide from '../components/Guide.jsx';

const TABS = [
  ['overview', 'Overview', 'Fleet health, total drive life and who is due for replacement', 'overview'],
  ['life', 'Fleet life', 'Ages, life stages and the failure-rate-by-age curve', 'life'],
  ['fleet', 'Fleet explorer', 'Load data, check it, browse and export scored drives', 'fleet'],
  ['queue', 'Replacement queue', 'Who to swap first, and the spares to order', 'queue'],
  ['lab', 'Model lab', 'Train, compare and ship models', 'lab'],
  ['predict', 'Drive predictor', 'Score one drive and get an explanation', 'predict'],
  ['ask', 'Ask AI', 'Ask which drives are most reliable, oldest or riskiest', 'ask'],
  ['report', 'Reports', 'Download PDF and CSV reports', 'report'],
  ['learn', 'Glossary and checklists', 'Terms and step-by-step lists', 'learn'],
  ['guide', 'How to use', 'Using the app, API and stack', 'guide'],
];

export default function Page() {
  const [tab, setTab] = useState('overview');
  const [rows, setRows] = useState(null), [meta, setMeta] = useState(null), [report, setReport] = useState(null), [err, setErr] = useState('');
  const [model, setModel] = useState(baseModel), [split, setSplit] = useState(baseModel.trainedThrough), [gen, setGen] = useState(0);
  const [notice, setNotice] = useState(null), [theme, setTheme] = useState('light');

  useEffect(() => { setTheme(document.documentElement.dataset.theme || 'light'); }, []);
  const flip = () => {
    const t = theme === 'dark' ? 'light' : 'dark';
    setTheme(t); document.documentElement.dataset.theme = t;
    try { localStorage.setItem('lastspin.theme', t); } catch {}
  };

  const reloadDemo = useCallback(() => {
    setErr(''); setNotice(null);
    fetch('/data/fleet.json').then((r) => { if (!r.ok) throw new Error('fleet.json returned ' + r.status); return r.json(); })
      .then((j) => { const rs = toRows(j); setRows(rs); setMeta(j.meta); setReport(inspect(rs, { format: 'demo', matched: j.columns, name: j.meta?.name })); setSplit(baseModel.trainedThrough); setGen((g) => g + 1); })
      .catch((e) => setErr('Could not load the demo fleet (' + e.message + '). Run npm run generate and redeploy.'));
  }, []);
  useEffect(() => { reloadDemo(); }, [reloadDemo]);

  const loadData = useCallback((newRows, info) => {
    const ps = periodsOf(newRows), rep = inspect(newRows, info);
    setRows(newRows); setMeta({ name: info.name, synthetic: false, horizonDays: info.horizonDays || 30 }); setReport(rep);
    setSplit(ps[Math.max(0, Math.floor(ps.length * 0.6) - 1)]); setGen((g) => g + 1); setTab('fleet');
    setNotice({ tone: rep.overall, text: `${rep.overall === 'ok' ? 'Your dataset loaded properly' : rep.overall === 'warn' ? 'Your dataset loaded, with warnings' : 'Your dataset has problems'}: ${rep.n.toLocaleString('en-US')} rows, ${rep.models.length} drive models, ${rep.periods.length} periods, ${rep.failures.toLocaleString('en-US')} failures. All tabs now use it.` });
  }, []);

  const ds = useMemo(() => (rows ? buildDataset(rows) : null), [rows]);
  const scores = useMemo(() => (ds ? scoreAll(model, ds.X, ds.n) : null), [ds, model]);
  const periods = useMemo(() => (rows ? periodsOf(rows) : []), [rows]);
  const stats = useMemo(() => (ds ? fleetStats(ds.rows, ds.y, scores, model, meta?.horizonDays || 30) : null), [ds, scores, model, meta]);
  const ctx = { ds, scores, model, setModel, split, setSplit, periods, meta, rows, loadData, reloadDemo, report, stats };
  const current = TABS.find((t) => t[0] === tab);

  return (
    <div className="app">
      <nav className="side" aria-label="Sections">
        <div className="brand">
          <svg width="40" height="40" viewBox="0 0 40 40" aria-hidden="true">
            <circle cx="20" cy="20" r="18" fill="none" stroke="#2f4a5c" strokeWidth="2" />
            <circle cx="20" cy="20" r="12" fill="none" stroke="#2f4a5c" strokeWidth="2" />
            <g className="spin" style={{ animationDuration: '3s', transformOrigin: '20px 20px' }}>
              <path d="M20 2 A18 18 0 0 1 36.6 13" fill="none" stroke="#2dd0dc" strokeWidth="3.5" strokeLinecap="round" />
              <path d="M20 8 A12 12 0 0 1 32 20" fill="none" stroke="#5ad0da" strokeWidth="2.5" strokeLinecap="round" opacity=".6" />
            </g>
            <circle cx="20" cy="20" r="3" fill="#fff" />
          </svg>
          <div><b>LastSpin</b><small>Replace it before it fails</small></div>
        </div>
        {TABS.map(([id, label, , icon]) => (
          <button key={id} className={'nav' + (tab === id ? ' on' : '')} onClick={() => setTab(id)} aria-current={tab === id ? 'page' : undefined}><Icon name={icon} />{label}</button>
        ))}
        <div className="foot">
          <button className="themebtn" onClick={flip} aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}><Icon name={theme === 'dark' ? 'sun' : 'moon'} />{theme === 'dark' ? 'Light theme' : 'Dark theme'}</button>
          <span>Runs in your browser. Data you upload stays on your device.</span>
        </div>
      </nav>
      <main>
        <div className="top">
          <div><h1>{current[1]}</h1><p>{current[2]}</p></div>
          <div className="pills">
            <span className="pill">Data: <b>{meta?.name || 'loading'}</b></span>
            <span className="pill">Model: <b>{model.name}</b></span>
            <span className="pill">Trained through: <b>{model.trainedThrough || split}</b></span>
          </div>
        </div>
        {err && <div className="msg err">{err}</div>}
        {notice && (
          <div className={'banner ' + (notice.tone === 'ok' ? '' : notice.tone)} role="status">
            <span>{notice.tone === 'ok' ? '✓ ' : '! '}{notice.text}</span>
            <button className="btn ghost sm" onClick={() => setNotice(null)}>Dismiss</button>
          </div>
        )}
        {!ds && !err && <div className="card empty">Loading fleet data…</div>}
        {ds && (
          <div key={gen}>
            {tab === 'overview' && <Overview ctx={ctx} />}
            {tab === 'life' && <Life ctx={ctx} />}
            {tab === 'fleet' && <Fleet ctx={ctx} />}
            {tab === 'queue' && <Queue ctx={ctx} />}
            {tab === 'lab' && <Lab ctx={ctx} />}
            {tab === 'predict' && <Predictor ctx={ctx} />}
            {tab === 'ask' && <Ask ctx={ctx} />}
            {tab === 'report' && <Report ctx={ctx} />}
            {tab === 'learn' && <Learn />}
            {tab === 'guide' && <Guide />}
          </div>
        )}
        {!ds && tab === 'learn' && <Learn />}
        {!ds && tab === 'guide' && <Guide />}
      </main>
    </div>
  );
}
