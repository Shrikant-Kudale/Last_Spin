// Generates a Backblaze-shaped SYNTHETIC fleet so the app works out of the box (no download needed).
// Replace with real data via pipeline/build_dataset.py. Output: public/data/fleet.json
import fs from 'node:fs';
import { COLUMNS } from '../lib/signals.js';
import { mulberry32 } from '../lib/ga.js';

const r = mulberry32(42);
const gauss = () => { let u = 0, v = 0; while (!u) u = r(); while (!v) v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
const logn = (m, s) => Math.max(1, Math.round(Math.exp(m + s * gauss())));
const PERIODS = ['2021Q1', '2021Q2', '2021Q3', '2021Q4', '2022Q1', '2022Q2', '2022Q3', '2022Q4'];
const MODELS = [
  { name: 'ST4000DM000', mult: 2.4, w: 0.26, age: [30000, 9000] },
  { name: 'ST12000NM0008', mult: 1.0, w: 0.28, age: [18000, 8000] },
  { name: 'HGST HMS5C4040BLE640', mult: 0.45, w: 0.26, age: [34000, 9000] },
  { name: 'TOSHIBA MG07ACA14TA', mult: 0.8, w: 0.20, age: [14000, 6000] },
];
const N = 14000, rows = [];
for (let i = 0; i < N; i++) {
  const p = Math.floor(r() * PERIODS.length), drift = p >= 4;
  let u = r() * (drift ? 1.12 : 1), m = MODELS[0];
  const ws = MODELS.map((x, k) => (k === 3 && drift ? x.w + 0.12 : x.w));
  for (let k = 0; k < MODELS.length; k++) { if (u < ws[k]) { m = MODELS[k]; break; } u -= ws[k]; if (k === MODELS.length - 1) m = MODELS[k]; }
  const hours = Math.max(500, Math.round(m.age[0] + m.age[1] * gauss()));
  const y = r() < 0.022 * m.mult * (hours > 30000 ? 1.5 : 1) ? 1 : 0;
  let s5 = 0, s187 = 0, s188 = 0, s197 = 0, s198 = 0, d197 = 0, temp = Math.round(31 + 3.5 * gauss() + (hours > 30000 ? 1.5 : 0));
  if (y) {
    if (r() < 0.76) {
      if (r() < 0.55) s5 = logn(4, 1.8);
      if (r() < 0.38) s187 = logn(2.6, 1.6);
      if (r() < 0.14) s188 = logn(1.2, 1);
      if (r() < 0.5) { s197 = logn(3, 1.6); if (r() < 0.65) d197 = Math.max(1, Math.round(s197 * (0.3 + 0.7 * r()))); }
      if (r() < 0.4) s198 = logn(2.5, 1.5);
      temp += Math.round(1.5 * r());
    }
  } else {
    if (r() < 0.07) s5 = logn(1.5, 1.4);
    if (r() < 0.035) s187 = logn(0.8, 0.9);
    if (r() < (drift ? 0.09 : 0.04)) s188 = logn(0.7, 1);
    if (r() < 0.045) { s197 = logn(1, 1.1); if (r() < 0.2) d197 = Math.max(1, Math.round(s197 * r())); }
    if (r() < 0.035) s198 = logn(1, 1);
  }
  const id = 'ZA' + i.toString(36).toUpperCase().padStart(4, '0') + Math.floor(r() * 1296).toString(36).toUpperCase().padStart(2, '0');
  rows.push([id, m.name, PERIODS[p], hours, s5, s187, s188, s197, s198, d197, Math.max(18, temp), y]);
}
const out = { meta: { name: 'LastSpin demo fleet (synthetic, Backblaze-shaped)', synthetic: true, horizonDays: 30, seed: 42, periods: PERIODS, models: MODELS.map((x) => x.name) }, columns: COLUMNS, rows };
fs.mkdirSync('public/data', { recursive: true });
fs.writeFileSync('public/data/fleet.json', JSON.stringify(out));
console.log(`fleet.json: ${rows.length} rows, ${rows.reduce((a, x) => a + x[11], 0)} failures`);
