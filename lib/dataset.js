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
  let skipped = 0;
  const head = splitLine(lines[0]).map((h) => h.trim());
  const col = {};
  head.forEach((h, i) => { if (MAP[h]) col[MAP[h]] = i; });
  const rows = [];
  for (let k = 1; k < lines.length && rows.length < limit; k++) {
    const c = splitLine(lines[k]);
    if (c.length < head.length * 0.5) { skipped++; continue; }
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
  return { rows, matched: Object.keys(col), skipped, total: lines.length - 1 };
}

export const SOURCE_COLUMN = Object.fromEntries(Object.entries(MAP).map(([c, k]) => [k, c]));
const median = (a) => { if (!a.length) return 0; const b = Float64Array.from(a).sort(); return b[b.length >> 1]; };

// Data-quality report shown after any dataset is loaded (demo, CSV or JSON).
export function inspect(rows, info = {}) {
  const n = rows.length, matched = info.matched || [], csv = info.format === 'csv';
  const periods = periodsOf(rows), models = [...new Set(rows.map((r) => r.model))];
  const failures = rows.reduce((a, r) => a + (r.y ? 1 : 0), 0);
  const unique = new Set(rows.map((r) => r.id)).size;
  const signals = SIGNALS.map((s) => {
    const found = matched.includes(s.key), vals = rows.map((r) => +r[s.key] || 0);
    return {
      key: s.key, name: s.name, smart: s.smart, unit: s.unit, found,
      source: found ? (csv ? SOURCE_COLUMN[s.key] : s.key) : s.key === 'd197' && csv ? 'derived (0 in single-day files)' : 'missing (treated as 0)',
      nonzero: vals.filter((v) => v > 0).length / (n || 1), min: Math.min(...vals), median: median(vals), max: Math.max(...vals),
    };
  });
  const smartFound = signals.filter((s) => s.key !== 'd197' && s.found).length;
  const tempOk = rows.filter((r) => r.temp > 0 && r.temp < 100).length / (n || 1);
  const checks = [
    { label: 'Rows parsed', status: n ? 'ok' : 'error', detail: `${n.toLocaleString('en-US')} rows${info.skipped ? `, ${info.skipped} malformed lines skipped` : ''}` },
    { label: 'Drive identifier', status: matched.includes('id') ? 'ok' : 'warn', detail: matched.includes('id') ? `${unique.toLocaleString('en-US')} unique serials` : 'No serial_number column; rows were numbered' },
    { label: 'Failure label', status: matched.includes('y') && failures ? 'ok' : 'warn', detail: matched.includes('y') ? (failures ? `${failures.toLocaleString('en-US')} failures found (${((failures / n) * 100).toFixed(2)}% of rows)` : 'Column found but no failures; accuracy metrics will be empty') : 'No failure column; you can score drives but not evaluate the model' },
    { label: 'Time periods', status: periods.length > 1 ? 'ok' : 'warn', detail: periods.length > 1 ? `${periods.length} periods (${periods[0]} to ${periods[periods.length - 1]})` : 'Only one period: the train/test split in the Model lab needs at least two' },
    { label: 'SMART signals', status: smartFound >= 5 ? 'ok' : smartFound ? 'warn' : 'error', detail: `${smartFound} of 7 raw signals found; missing ones count as 0` },
    { label: 'Repeated serials', status: n - unique > 0.2 * n ? 'warn' : 'ok', detail: n - unique > 0.2 * n ? 'Many rows share a serial (daily files repeat each drive). Use pipeline/build_dataset.py for one snapshot per month.' : 'Mostly one row per drive' },
    { label: 'Value sanity', status: tempOk > 0.95 ? 'ok' : 'warn', detail: `${(tempOk * 100).toFixed(0)}% of temperatures are between 1 and 99 C` },
  ];
  const overall = checks.some((c) => c.status === 'error') ? 'error' : checks.some((c) => c.status === 'warn') ? 'warn' : 'ok';
  return { name: info.name || 'dataset', format: info.format || 'demo', n, periods, models, failures, unique, signals, checks, overall, preview: rows.slice(0, 5), loadedAt: new Date().toISOString() };
}
