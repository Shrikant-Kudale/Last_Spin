// The eight health signals LastSpin reasons about, with the transforms used for scoring.
export const COLUMNS = ['id', 'model', 'period', 'hours', 's5', 's187', 's188', 's197', 's198', 'd197', 'temp', 'y'];

// kind: count -> log1p(value); temp -> raw degrees C; years -> hours / 8760
// lo/hi/w are the hand-set defaults (in transformed units). min/max bound the GA search.
export const SIGNALS = [
  { key: 's5',    name: 'Reallocated sectors',              smart: 'SMART 5',    kind: 'count', min: 0,  max: 8.5, lo: 0.7, hi: 5,   w: 0.7,  unit: 'sectors' },
  { key: 's187',  name: 'Reported uncorrectable errors',    smart: 'SMART 187',  kind: 'count', min: 0,  max: 8.5, lo: 0.7, hi: 4,   w: 0.8,  unit: 'errors' },
  { key: 's188',  name: 'Command timeouts',                 smart: 'SMART 188',  kind: 'count', min: 0,  max: 8.5, lo: 2,   hi: 6,   w: 0.25, unit: 'events' },
  { key: 's197',  name: 'Current pending sectors',          smart: 'SMART 197',  kind: 'count', min: 0,  max: 8.5, lo: 0.7, hi: 4,   w: 0.9,  unit: 'sectors' },
  { key: 's198',  name: 'Offline uncorrectable sectors',    smart: 'SMART 198',  kind: 'count', min: 0,  max: 8.5, lo: 0.7, hi: 4,   w: 0.8,  unit: 'sectors' },
  { key: 'd197',  name: '30-day growth in pending sectors', smart: 'Δ SMART 197', kind: 'count', min: 0, max: 8.5, lo: 0.7, hi: 3.5, w: 0.6,  unit: 'sectors' },
  { key: 'temp',  name: 'Temperature',                      smart: 'SMART 194',  kind: 'temp',  min: 20, max: 70,  lo: 40,  hi: 55,  w: 0.3,  unit: '°C' },
  { key: 'hours', name: 'Power-on age',                     smart: 'SMART 9',    kind: 'years', min: 0,  max: 10,  lo: 3,   hi: 8,   w: 0.25, unit: 'hours' },
];

export const IDX = Object.fromEntries(SIGNALS.map((s, i) => [s.key, i]));
export const tx = (s, v) => {
  v = +v || 0;
  return s.kind === 'count' ? Math.log1p(Math.max(0, v)) : s.kind === 'years' ? v / 8760 : v;
};
export const invTx = (s, t) => (s.kind === 'count' ? Math.expm1(t) : s.kind === 'years' ? t * 8760 : t);
