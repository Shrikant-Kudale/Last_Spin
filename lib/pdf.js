import { SIGNALS } from './signals.js';
const safe = (s) => String(s ?? '').replace(/Δ/g, 'delta ').replace(/[^\x20-\x7E°]/g, '');
const pctf = (v, d = 2) => `${(v * 100).toFixed(d)}%`;

// Client-side PDF (jsPDF + autoTable, loaded on demand so the first page stays light).
export async function buildPdf({ meta, stats: s, model, report, queue, period, sections }) {
  const { jsPDF } = await import('jspdf');
  const mod = await import('jspdf-autotable');
  const autoTable = [mod.default, mod.default?.default, mod.autoTable].find((f) => typeof f === 'function');
  if (!autoTable) throw new Error('PDF table plugin could not be loaded');
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  let y = 50;
  const room = (need) => { if (y + need > 790) { doc.addPage(); y = 50; } };
  const h = (t) => { room(60); doc.setFont('helvetica', 'bold'); doc.setFontSize(13); doc.setTextColor(14, 124, 134); doc.text(safe(t), 40, y); y += 6; doc.setTextColor(20, 32, 43); };
  const p = (t) => { doc.setFont('helvetica', 'normal'); doc.setFontSize(9.5); const L = doc.splitTextToSize(safe(t), 515); room(L.length * 12 + 6); y += 12; doc.text(L, 40, y); y += L.length * 12 - 4 + 8; };
  const table = (head, body) => { room(60); autoTable(doc, { startY: y + 6, head: [head.map(safe)], body: body.map((r) => r.map(safe)), styles: { fontSize: 8.5, cellPadding: 3 }, headStyles: { fillColor: [14, 124, 134] }, margin: { left: 40, right: 40 } }); y = doc.lastAutoTable.finalY + 20; };

  doc.setFont('helvetica', 'bold'); doc.setFontSize(24); doc.text('LastSpin fleet report', 40, y); y += 18;
  doc.setFont('helvetica', 'normal'); doc.setFontSize(10); doc.setTextColor(91, 107, 122);
  doc.text(safe(`${meta?.name || 'Dataset'}${meta?.synthetic ? ' (synthetic demo data)' : ''}  |  Model: ${model.name}  |  ${new Date().toISOString().slice(0, 10)}`), 40, y); doc.setTextColor(20, 32, 43); y += 10;

  h('Summary');
  table(['Measure', 'Value'], [
    ['Drive snapshots', s.n.toLocaleString('en-US')], ['Failures within horizon', `${s.fails.toLocaleString('en-US')} (${pctf(s.rate)} of snapshots, ${s.horizon}-day window)`],
    [meta?.synthetic ? 'Annualised failure rate (demo data is enriched with failures)' : 'Estimated annualised failure rate', pctf(s.afr)], ['Total drive-years', Math.round(s.totalYears).toLocaleString('en-US')],
    ['Average / median / oldest age (years)', `${s.avgYears.toFixed(1)} / ${s.medianYears.toFixed(1)} / ${s.maxYears.toFixed(1)}`], ['Drives 4+ years old', pctf(s.share4, 1)],
    ['Replace / Watch / Healthy', `${s.bands.Replace} / ${s.bands.Watch} / ${s.bands.Healthy}`],
  ]);
  if (sections.life) {
    h('Fleet life');
    table(['Age (years)', 'Drives', 'Failures', 'AFR (95% interval)'], s.ages.filter((a) => a.n).map((a) => [a.label, a.n, a.fails, `${pctf(a.afr)} (${pctf(a.lo)} to ${pctf(a.hi)})`]));
    table(['Life stage', 'Drives', 'Share'], s.stages.map((x) => [x.label, x.n, pctf(x.n / s.n, 1)]));
  }
  if (sections.reliability) {
    h('Reliability ranking (lowest failure rate first)');
    table(['Drive model', 'Maker', 'Drives', 'Failures', 'AFR (95% interval)', 'Avg age (y)'], s.byModel.map((m) => [m.name, m.mfr, m.n, m.fails, `${pctf(m.afr)} (${pctf(m.lo)} to ${pctf(m.hi)})`, m.avgYears.toFixed(1)]));
    p('AFR is annualised from the short label window. Groups with few drives have wide intervals; rank with care.');
  }
  if (sections.queue && queue.length) {
    h(`Replacement queue, top ${queue.length} (${period})`);
    table(['#', 'Serial', 'Drive model', 'Risk', 'Main reasons'], queue.map((q, i) => [i + 1, q.serial, q.model, q.risk, q.why]));
  }
  if (sections.quality && report) {
    h('Dataset checks');
    table(['Check', 'Status', 'Detail'], report.checks.map((c) => [c.label, c.status.toUpperCase(), c.detail]));
    table(['Signal', 'Source', 'Non-zero', 'Median', 'Max'], report.signals.map((x) => [x.name, x.source, pctf(x.nonzero, 1), x.median, x.max]));
  }
  if (sections.notes) {
    h('Method notes');
    p(`Health score is 100 x (1 - risk). Risk combines ${SIGNALS.length} SMART-based signals with a weighted fuzzy OR. Replace at or above ${model.threshold.toFixed(2)}, Watch from ${(model.threshold / 2).toFixed(2)}. Risk is a ranking score, not a calibrated probability. Models were evaluated on later periods than they were trained on.`);
  }
  const n = doc.internal.getNumberOfPages();
  for (let i = 1; i <= n; i++) { doc.setPage(i); doc.setFontSize(8); doc.setTextColor(120); doc.text(`LastSpin  |  page ${i} of ${n}`, 40, 820); }
  return doc;
}
