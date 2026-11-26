'use client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import baseModel from '../data/model.json';
import { toRows, buildDataset, periodsOf } from '../lib/dataset.js';
import { scoreAll } from '../lib/scoring.js';
import Overview from '../components/Overview.jsx';
import Fleet from '../components/Fleet.jsx';
import Queue from '../components/Queue.jsx';
import Lab from '../components/Lab.jsx';
import Predictor from '../components/Predictor.jsx';
import Learn from '../components/Learn.jsx';
import Guide from '../components/Guide.jsx';

const TABS = [
  ['overview', 'Overview', 'Fleet health at a glance'],
  ['fleet', 'Fleet explorer', 'Browse, filter and export scored drives'],
  ['queue', 'Replacement queue', 'Who to swap first, and the spares to order'],
  ['lab', 'Model lab', 'Train, compare and ship models'],
  ['predict', 'Drive predictor', 'Score one drive and get an explanation'],
  ['learn', 'Glossary and checklists', 'Terms and step-by-step lists'],
  ['guide', 'How to use', 'Using the app, API and stack'],
];

export default function Page() {
  const [tab, setTab] = useState('overview');
  const [rows, setRows] = useState(null), [meta, setMeta] = useState(null), [err, setErr] = useState('');
  const [model, setModel] = useState(baseModel), [split, setSplit] = useState(baseModel.trainedThrough), [gen, setGen] = useState(0);

  const reloadDemo = useCallback(() => {
    setErr('');
    fetch('/data/fleet.json').then((r) => { if (!r.ok) throw new Error('fleet.json returned ' + r.status); return r.json(); })
      .then((j) => { setRows(toRows(j)); setMeta(j.meta); setSplit(baseModel.trainedThrough); setGen((g) => g + 1); })
      .catch((e) => setErr('Could not load the demo fleet (' + e.message + '). Run npm run generate and redeploy.'));
  }, []);
  useEffect(() => { reloadDemo(); }, [reloadDemo]);

  const loadData = useCallback((newRows, newMeta) => {
    const ps = periodsOf(newRows);
    setRows(newRows); setMeta(newMeta); setSplit(ps[Math.max(0, Math.floor(ps.length * 0.6) - 1)]); setGen((g) => g + 1);
  }, []);

  const ds = useMemo(() => (rows ? buildDataset(rows) : null), [rows]);
  const scores = useMemo(() => (ds ? scoreAll(model, ds.X, ds.n) : null), [ds, model]);
  const periods = useMemo(() => (rows ? periodsOf(rows) : []), [rows]);
  const ctx = { ds, scores, model, setModel, split, setSplit, periods, meta, rows, loadData, reloadDemo };
  const current = TABS.find((t) => t[0] === tab);

  return (
    <div className="app">
      <nav className="side" aria-label="Sections">
        <div className="brand">
          <svg width="40" height="40" viewBox="0 0 40 40" aria-hidden="true">
            <circle cx="20" cy="20" r="18" fill="none" stroke="#2f4a5c" strokeWidth="2" />
            <circle cx="20" cy="20" r="12" fill="none" stroke="#2f4a5c" strokeWidth="2" />
            <path d="M20 2 A18 18 0 0 1 36.6 13" fill="none" stroke="#2dd0dc" strokeWidth="3.5" strokeLinecap="round" />
            <path d="M20 8 A12 12 0 0 1 32 20" fill="none" stroke="#5ad0da" strokeWidth="2.5" strokeLinecap="round" opacity=".6" />
            <circle cx="20" cy="20" r="3" fill="#fff" />
          </svg>
          <div><b>LastSpin</b><small>Replace it before it fails</small></div>
        </div>
        {TABS.map(([id, label]) => (
          <button key={id} className={'nav' + (tab === id ? ' on' : '')} onClick={() => setTab(id)} aria-current={tab === id ? 'page' : undefined}>{label}</button>
        ))}
        <div className="foot">Runs in your browser. Data you upload stays on your device.</div>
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
        {!ds && !err && <div className="card empty">Loading fleet data…</div>}
        {ds && (
          <div key={gen}>
            {tab === 'overview' && <Overview ctx={ctx} />}
            {tab === 'fleet' && <Fleet ctx={ctx} />}
            {tab === 'queue' && <Queue ctx={ctx} />}
            {tab === 'lab' && <Lab ctx={ctx} />}
            {tab === 'predict' && <Predictor ctx={ctx} />}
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
