import { bandOf } from './scoring.js';

export const manufacturer = (m = '') =>
  /^ST\d/i.test(m) || /seagate/i.test(m) ? 'Seagate' : /^HGST/i.test(m) ? 'HGST' : /^(WDC|WD)/i.test(m) ? 'WDC' : /toshiba/i.test(m) ? 'Toshiba' : /hitachi/i.test(m) ? 'Hitachi' : 'Other';

export const STAGES = [
  { key: 'burn', label: 'Burn-in (under 1 year)' },
  { key: 'useful', label: 'Useful life (1 to 4 years)' },
  { key: 'wear', label: 'Wear-out (4+ years)' },
];
export const stageIndex = (hours) => { const y = hours / 8760; return y < 1 ? 0 : y < 4 ? 1 : 2; };
export const stageOf = (hours) => STAGES[stageIndex(hours)];
const EDGES = [1, 2, 3, 4, 5, 6];
const AGE_LABELS = ['Under 1', '1 to 2', '2 to 3', '3 to 4', '4 to 5', '5 to 6', '6+'];
const ageIndex = (h) => { const y = h / 8760; let i = 0; while (i < EDGES.length && y >= EDGES[i]) i++; return i; };

// Wilson score interval for a proportion.
export function wilson(k, n, z = 1.96) {
  if (!n) return [0, 0];
  const p = k / n, d = 1 + (z * z) / n, c = p + (z * z) / (2 * n), m = z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n));
  return [Math.max(0, (c - m) / d), Math.min(1, (c + m) / d)];
}

// All fleet-level numbers used by Overview, Fleet life, Reports and the AI context.
// AFR is annualised from the horizon label: (failures within horizon / snapshots) x 365 / horizon.
export function fleetStats(rows, y, scores, model, horizon = 30) {
  const n = rows.length, f = 365 / horizon;
  const bands = { Healthy: 0, Watch: 0, Replace: 0 };
  const mm = {}, mf = {}, hs = new Array(n);
  const ages = AGE_LABELS.map((label, i) => ({ label, n: 0, fails: 0, mid: i < 6 ? i + 0.5 : 6.5 }));
  const stages = STAGES.map((s) => ({ ...s, n: 0 }));
  let fails = 0, hours = 0, risk = 0;
  rows.forEach((r, i) => {
    const b = bandOf(model, scores[i]);
    bands[b]++; fails += y[i]; hours += r.hours; risk += scores[i]; hs[i] = r.hours;
    const add = (map, key, extra) => {
      const o = map[key] || (map[key] = { name: key, n: 0, fails: 0, hours: 0, risk: 0, replace: 0, ...extra });
      o.n++; o.fails += y[i]; o.hours += r.hours; o.risk += scores[i]; if (b === 'Replace') o.replace++;
    };
    add(mm, r.model, { mfr: manufacturer(r.model) }); add(mf, manufacturer(r.model));
    const a = ages[ageIndex(r.hours)]; a.n++; a.fails += y[i];
    stages[stageIndex(r.hours)].n++;
  });
  const fin = (o) => { const [lo, hi] = wilson(o.fails, o.n); return { ...o, afr: (o.fails / o.n) * f, lo: lo * f, hi: hi * f, years: o.hours / 8760, avgYears: o.hours / 8760 / o.n, meanRisk: o.risk / o.n }; };
  hs.sort((a, b) => a - b);
  return {
    n, fails, rate: fails / n, afr: (fails / n) * f, horizon, bands, meanRisk: risk / n,
    totalYears: hours / 8760, avgYears: hours / 8760 / n, medianYears: (hs[n >> 1] || 0) / 8760, maxYears: (hs[n - 1] || 0) / 8760,
    share4: stages[2].n / n,
    byModel: Object.values(mm).map(fin).sort((a, b) => a.afr - b.afr),
    byMfr: Object.values(mf).map(fin).sort((a, b) => a.afr - b.afr),
    ages: ages.map((a) => { const [lo, hi] = wilson(a.fails, a.n); return { ...a, afr: a.n ? (a.fails / a.n) * f : 0, lo: lo * f, hi: hi * f }; }),
    stages,
  };
}

const r1 = (v) => Math.round(v * 10) / 10, r2 = (v) => Math.round(v * 100) / 100;
// Compact, serial-free summary sent to the AI. Names are truncated; values are data, not instructions.
export function aiContext(s, meta, model) {
  const grp = (o) => ({ name: String(o.name).slice(0, 40), drives: o.n, failures: o.fails, afrPct: r2(o.afr * 100), afrLowPct: r2(o.lo * 100), afrHighPct: r2(o.hi * 100), avgAgeYears: r1(o.avgYears), meanRisk: r2(o.meanRisk), replaceNow: o.replace });
  return {
    dataset: String(meta?.name || 'dataset').slice(0, 80), synthetic: !!meta?.synthetic, horizonDays: s.horizon,
    model: { name: String(model.name).slice(0, 60), threshold: r2(model.threshold) },
    fleet: { drives: s.n, failures: s.fails, annualisedFailurePct: r2(s.afr * 100), totalDriveYears: Math.round(s.totalYears), avgAgeYears: r1(s.avgYears), medianAgeYears: r1(s.medianYears), share4plusPct: r1(s.share4 * 100) },
    bands: s.bands, byModel: s.byModel.slice(0, 15).map(grp), byManufacturer: s.byMfr.slice(0, 8).map(grp),
    ageBands: s.ages.map((a) => ({ band: a.label, drives: a.n, afrPct: r2(a.afr * 100) })),
  };
}
