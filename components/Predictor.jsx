'use client';
import { useEffect, useState } from 'react';
import { Card, Chip, Meter, bandTone } from './Ui.jsx';
import { scoreRow, reasons, bandOf } from '../lib/scoring.js';
import { SIGNALS } from '../lib/signals.js';
import HardDrive from './HardDrive.jsx';
import { stageOf } from '../lib/fleet.js';
import { download } from '../lib/format.js';

const PRESETS = {
  Healthy: { s5: 0, s187: 0, s188: 0, s197: 0, s198: 0, d197: 0, temp: 30, hours: 12000 },
  Aging: { s5: 8, s187: 0, s188: 3, s197: 0, s198: 0, d197: 0, temp: 41, hours: 52000 },
  Failing: { s5: 120, s187: 14, s188: 5, s197: 48, s198: 20, d197: 30, temp: 47, hours: 38000 },
};

export default function Predictor({ ctx }) {
  const { model } = ctx;
  const [row, setRow] = useState(PRESETS.Aging);
  const [ai, setAi] = useState(null), [busy, setBusy] = useState(false), [origin, setOrigin] = useState('https://YOUR-APP.vercel.app');
  useEffect(() => setOrigin(window.location.origin), []);
  const risk = scoreRow(model, row), band = bandOf(model, risk), why = reasons(model, row);
  const set = (k, v) => { setRow({ ...row, [k]: Math.max(0, +v || 0) }); setAi(null); };

  async function explain() {
    setBusy(true); setAi(null);
    try {
      const res = await fetch('/api/explain', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ risk, band, reasons: why.slice(0, 4), modelName: model.name }) });
      if (!res.ok) throw new Error(String(res.status));
      setAi(await res.json());
    } catch { setAi({ text: 'The explanation service could not be reached. The score above is unaffected; try again in a moment.', provider: 'none' }); }
    setBusy(false);
  }
  const stage = stageOf(row.hours);
  const result = { model: model.name, input: row, ageYears: +(row.hours / 8760).toFixed(2), lifeStage: stage.label, risk: +risk.toFixed(4), health: Math.round((1 - risk) * 100), band, reasons: why.slice(0, 4), explanation: ai?.text || null };
  const curl = `curl -X POST ${origin}/api/predict \\\n  -H "Content-Type: application/json" \\\n  -d '${JSON.stringify({ records: [{ id: 'sn-001', ...row }] })}'`;
  return (
    <div className="grid c2">
      <Card title="Drive health inputs" right={Object.keys(PRESETS).map((p) => <button key={p} className="btn ghost sm" onClick={() => { setRow(PRESETS[p]); setAi(null); }}>{p}</button>)}>
        <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(200px,1fr))', gap: 12 }}>
          {SIGNALS.map((s) => (
            <label className="f" key={s.key}>{s.name} <span style={{ opacity: 0.7 }}>({s.smart}, {s.unit})</span>
              <input type="number" min="0" value={row[s.key]} onChange={(e) => set(s.key, e.target.value)} /></label>
          ))}
        </div>
        <p className="note">Enter raw SMART values as Backblaze reports them. The 30-day growth is the increase in SMART 197 over the last month (0 if unknown).</p>
        <h3 style={{ margin: '16px 0 6px', fontSize: 15 }}>Call the same model over HTTP</h3>
        <pre>{curl}</pre>
      </Card>
      <div>
        <Card title="Result" right={<button className="btn ghost sm" onClick={() => download('lastspin_prediction.json', JSON.stringify(result, null, 2), 'application/json')}>Download JSON</button>}>
          <div className="row" style={{ justifyContent: 'space-between', marginBottom: 8 }}>
            <div><div style={{ fontSize: 40, fontWeight: 700, letterSpacing: '-.03em', lineHeight: 1 }}>{result.health}</div><span className="note" style={{ margin: 0 }}>health score (100 = healthy)</span><p className="note">Age {result.ageYears} years: {stage.label}</p></div>
            <HardDrive risk={risk} size={130} label={`${result.health}/100`} />
            <Chip tone={bandTone[band]}>{band}</Chip>
          </div>
          <Meter value={risk} tone={bandTone[band] === 'ok' ? '' : bandTone[band]} />
          <p className="note">Risk {risk.toFixed(3)}; replace at {model.threshold.toFixed(2)} or above, watch from {(model.threshold / 2).toFixed(2)}. Model: {model.name}.</p>
          <h3 style={{ margin: '14px 0 8px', fontSize: 15 }}>What drives the score</h3>
          {why.length ? why.slice(0, 5).map((r) => (
            <div key={r.key} className="barrow" style={{ marginBottom: 6 }}><span>{r.name}</span><div className="track"><i style={{ width: `${Math.min(100, r.contrib * 100)}%` }} /></div><em>{r.value}</em></div>
          )) : <p className="note">No signal is above its warning level.</p>}
        </Card>
        <Card title="Plain-language explanation" right={<>
          <button className="btn sm" onClick={explain} disabled={busy}>{busy ? 'Writing…' : 'Explain this score'}</button>
          {ai && <button className="btn ghost sm" onClick={() => download('lastspin_explanation.txt', ai.text)}>Download</button>}
        </>}>
          {ai ? <><div className="explain">{ai.text}</div><p className="note">Written by: {ai.provider}. Providers are tried in this order: cache, Gemini, OpenRouter, Pollinations, Ollama, built-in template.</p></> : <p className="note">Generates a short note for operators. Only the signal values are sent, never serial numbers.</p>}
        </Card>
      </div>
    </div>
  );
}
