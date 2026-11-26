import { SIGNALS, tx } from './signals.js';

export const toRows = (json) => json.rows.map((r) => { const o = {}; json.columns.forEach((k, i) => (o[k] = r[i])); return o; });

export function buildDataset(rows) {
  const n = rows.length, d = SIGNALS.length, X = new Float64Array(n * d), y = new Uint8Array(n);
  rows.forEach((r, i) => { SIGNALS.forEach((s, j) => (X[i * d + j] = tx(s, r[s.key]))); y[i] = r.y ? 1 : 0; });
  return { rows, X, y, n };
}
export const periodsOf = (rows) => [...new Set(rows.map((r) => r.period))].sort();
export const splitByPeriod = (rows, through) => ({ train: rows.filter((r) => r.period <= through), test: rows.filter((r) => r.period > through) });

function splitLine(line) {
  const out = []; let cur = '', q = false;
  for (const ch of line) { if (ch === '"') q = !q; else if (ch === ',' && !q) { out.push(cur); cur = ''; } else cur += ch; }
  out.push(cur);
  return out;
}
const MAP = { serial_number: 'id', model: 'model', date: 'date', smart_5_raw: 's5', smart_187_raw: 's187', smart_188_raw: 's188', smart_197_raw: 's197', smart_198_raw: 's198', smart_9_raw: 'hours', smart_194_raw: 'temp', failure: 'y' };

// Parse Backblaze-format CSV (daily drive stats). Missing columns default to 0.
export function rowsFromCsv(text, limit = 300000) {
  const lines = text.split(/\r?\n/).filter(Boolean);
  const head = splitLine(lines[0]).map((h) => h.trim());
  const col = {};
  head.forEach((h, i) => { if (MAP[h]) col[MAP[h]] = i; });
  const rows = [];
  for (let k = 1; k < lines.length && rows.length < limit; k++) {
    const c = splitLine(lines[k]);
    const num = (key) => (col[key] === undefined ? 0 : Number(c[col[key]]) || 0);
    const date = col.date === undefined ? '' : c[col.date];
    const m = /^(\d{4})-(\d{2})/.exec(date);
    let temp = num('temp');
    if (temp > 100) temp = temp & 0xff; // raw 194 can pack min/max in higher bytes
    rows.push({
      id: col.id === undefined ? `row-${k}` : c[col.id], model: col.model === undefined ? 'unknown' : c[col.model],
      period: m ? `${m[1]}Q${Math.ceil(Number(m[2]) / 3)}` : 'all', hours: num('hours'),
      s5: num('s5'), s187: num('s187'), s188: num('s188'), s197: num('s197'), s198: num('s198'), d197: 0, temp, y: num('y') ? 1 : 0,
    });
  }
  return { rows, matched: Object.keys(col) };
}
