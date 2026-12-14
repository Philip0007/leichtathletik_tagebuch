// stats.js (View) – Tab „Statistik“: Kennzahlen, Bestleistungen, Diagramme (Chart.js lokal), Verlauf pro Übung

import { h, icon, openSheet, segmented, emptyState } from '../ui.js';
import { S } from '../state.js';
import { fmtDate, fmtDateLong, fmtKg, fmtMeters, fmtNum, weekStart } from '../format.js';
import { CATS, TYPES, setsText, summarize } from '../meta.js';
import * as st from '../stats.js';
import { openSessionEditor } from './session.js';

let range = '3m', disc = 'kugel', strengthId = null, metric = 'kg';
let charts = [];

const css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
const shortDate = (iso, withYear) => { const [y, m, d] = iso.split('-'); return `${d}.${m}.${withYear ? y.slice(2) : ''}`; };
const RANGES = [{ value: '4w', label: '4 Wochen' }, { value: '3m', label: '3 Monate' }, { value: 'season', label: 'Saison' }, { value: 'all', label: 'Alles' }];
const KG_COLORS = ['#ff9500', '#ffc247', '#c26a00'];

/* ---------- Diagramm-Helfer ---------- */
function baseOptions(extra = {}) {
  const text = css('--text2'), grid = css('--sep');
  return {
    responsive: true, maintainAspectRatio: false, animation: { duration: 450 },
    interaction: { mode: 'nearest', intersect: false },
    plugins: { legend: { display: false, position: 'bottom', labels: { color: text, usePointStyle: true, boxWidth: 8, font: { size: 12 } } }, tooltip: { padding: 10, cornerRadius: 10 } },
    scales: {
      x: { ticks: { color: text, maxRotation: 0, autoSkipPadding: 14 }, grid: { display: false } },
      y: { ticks: { color: text, callback: v => fmtNum(v) }, grid: { color: grid } },
    },
    ...extra,
  };
}
function chartCard(title, sub, controls, bodyEl) {
  return h('div', { class: 'card chart-card' }, h('h3', {}, title), sub ? h('p', { class: 'sub' }, sub) : null, controls || null, bodyEl);
}
const note = text => h('div', { class: 'empty', style: { padding: '22px 8px' } }, h('p', { style: { margin: 0 } }, text));
function canvasBox() { const cv = h('canvas'); return { cv, box: h('div', { class: 'chart-wrap' }, cv) }; }
function mount(queue, cv, config) { queue.push(() => { charts.push(new window.Chart(cv, config)); }); }

/* ---------- Verlauf pro Übung (Sheet) ---------- */
function detailText(ex) {
  if (ex.type === 'strength') return setsText(ex.data.sets);
  if (ex.type === 'throw') {
    const ds = (ex.data.throws || []).filter(t => t.distance != null).map(t => `${fmtNum(t.distance, 2)}${t.foul ? '✗' : ''}`).join(' · ');
    return `${fmtNum(ex.data.implementKg)} kg: ${ds}`;
  }
  return summarize(ex);
}
export function openExerciseHistory(exerciseId, name) {
  openSheet({
    title: name, full: true,
    build(api) {
      const items = st.historyFor(exerciseId);
      if (!items.length) { api.body.append(note('Noch keine Einträge.')); return; }
      api.body.append(h('div', { class: 'group' }, items.map(({ date, session, ex }) =>
        h('button', { class: 'row', style: { width: '100%', textAlign: 'left', alignItems: 'flex-start', padding: '12px 16px' }, onclick: () => openSessionEditor({ id: session.id }) },
          h('div', { class: 'lbl' }, h('div', { style: { fontWeight: 700 } }, fmtDateLong(date)), h('div', { class: 'sub', style: { marginTop: '2px' } }, detailText(ex)), ex.note ? h('div', { class: 'sub' }, `„${ex.note}“`) : null)))));
    },
  });
}

/* ---------- Ansicht ---------- */
export const statsView = {
  leave() { charts.forEach(c => c.destroy()); charts = []; },
  render(el, rerender) {
    statsView.leave();
    const from = st.rangeStart(range), queue = [], longRange = range === 'all' || range === 'season';
    const hasChart = typeof window.Chart !== 'undefined';
    const ov = st.overview();

    if (!S.sessions.length && !S.competitions.length) {
      el.replaceChildren(h('div', { class: 'page-head' }, h('h1', {}, 'Statistik')),
        h('div', { class: 'card' }, emptyState('Noch keine Daten', 'Sobald du Trainings oder Wettkämpfe einträgst, siehst du hier deine Fortschritte.')));
      return;
    }

    /* Kennzahlen */
    const kpi = (v, label, emoji) => h('div', { class: 'kpi' }, h('div', { class: 'v' }, emoji ? `${emoji} ${v}` : String(v)), h('div', { class: 'l' }, label));
    const kpis = h('div', { class: 'kpis' }, kpi(ov.week, 'Diese Woche'), kpi(ov.month, 'Dieser Monat'), kpi(ov.streak, ov.streak === 1 ? 'Woche in Folge' : 'Wochen in Folge', ov.streak ? '🔥' : ''), kpi(ov.total, 'Trainings gesamt'));

    /* Bestleistungen */
    const recs = [...st.buildRecords().values()];
    const recRow = (icn, title, sub, value, onclick) => h(onclick ? 'button' : 'div', { class: 'row rec', style: onclick ? { width: '100%', textAlign: 'left' } : {}, onclick },
      h('div', { class: 'lbl' }, h('div', { style: { fontWeight: 600 } }, icn ? `${icn} ${title}` : title), h('div', { class: 'sub' }, sub)), h('div', { class: 'rv' }, value));
    const throws = recs.filter(r => r.kind === 'throw' || r.kind === 'comp').sort((a, b) => a.label.localeCompare(b.label, 'de') || (b.kg - a.kg) || (a.kind === 'comp') - (b.kind === 'comp'));
    const lifts = [...new Set(recs.filter(r => r.kind === 'kg').map(r => r.exerciseId))].map(id => ({ kg: recs.find(r => r.kind === 'kg' && r.exerciseId === id), rm: recs.find(r => r.kind === '1rm' && r.exerciseId === id) }))
      .sort((a, b) => a.kg.label.localeCompare(b.kg.label, 'de'));
    const recSection = h('div', {},
      h('div', { class: 'section-title' }, 'Bestleistungen'),
      throws.length ? h('div', { class: 'group' }, throws.map(r => recRow(r.kind === 'comp' ? '🏆' : '', r.kind === 'comp' ? `${r.label} · Wettkampf` : r.label, `${fmtNum(r.kg)} kg · ${fmtDate(r.date)}${r.name ? ' · ' + r.name : ''}`, fmtMeters(r.value), r.exerciseId ? () => openExerciseHistory(r.exerciseId, r.label) : null))) : null,
      lifts.length ? h('div', { class: 'group', style: { marginTop: '10px' } }, lifts.map(({ kg, rm }) => recRow('', kg.label, `${fmtDate(kg.date)}${kg.reps ? ` · ${kg.reps} Wdh.` : ''}${rm ? ` · 1RM ≈ ${fmtNum(rm.value, 1)} kg (${rm.from})` : ''}`, fmtKg(kg.value), () => openExerciseHistory(kg.exerciseId, kg.label)))) : null,
      !throws.length && !lifts.length ? h('div', { class: 'card' }, note('Trage Weiten oder Gewichte ein, dann erscheinen hier deine Bestleistungen.')) : null);

    /* 1) Weitenentwicklung */
    const series = st.throwSeries(disc, from);
    const dates = [...new Set([...series.byKg.values()].flatMap(m => [...m.keys()]).concat([...series.comp.keys()]))].sort();
    const throwBody = h('div');
    if (!hasChart) throwBody.append(note('Diagramme konnten nicht geladen werden.'));
    else if (!dates.length) throwBody.append(note(`Keine ${disc === 'kugel' ? 'Kugel' : 'Hammer'}-Weiten im gewählten Zeitraum.`));
    else {
      const { cv, box } = canvasBox(); throwBody.append(box);
      const sets = [...series.byKg].sort((a, b) => b[0] - a[0]).map(([kg, m], i) => ({ label: `Training ${fmtNum(kg)} kg`, data: dates.map(d => m.get(d) ?? null), borderColor: KG_COLORS[i % 3], backgroundColor: KG_COLORS[i % 3], tension: 0.3, spanGaps: true, pointRadius: 4, borderWidth: 2.5 }));
      if (series.comp.size) sets.push({ label: 'Wettkampf', data: dates.map(d => series.comp.get(d) ?? null), borderColor: css('--c-wettkampf'), backgroundColor: css('--c-wettkampf'), showLine: false, pointRadius: 7, pointStyle: 'rectRot' });
      const opt = baseOptions();
      opt.plugins.legend.display = sets.length > 1;
      opt.plugins.tooltip.callbacks = { title: i => fmtDate(dates[i[0].dataIndex]), label: c => `${c.dataset.label}: ${fmtMeters(c.parsed.y)}` };
      opt.scales.y.ticks.callback = v => fmtNum(v, 1);
      mount(queue, cv, { type: 'line', data: { labels: dates.map(d => shortDate(d, longRange)), datasets: sets }, options: opt });
    }
    const throwCard = chartCard('Weitenentwicklung', 'Beste Weite pro Training', segmented([{ value: 'kugel', label: 'Kugel' }, { value: 'hammer', label: 'Hammer' }], disc, v => { disc = v; rerender(); }), throwBody);

    /* 2) Kraft: Gewicht / 1RM */
    const lifted = st.strengthExercises();
    if (!lifted.find(e => e.id === strengthId)) strengthId = lifted[0]?.id ?? null;
    const strBody = h('div'), strControls = h('div', { style: { display: 'flex', flexDirection: 'column', gap: '8px', margin: '4px 0 6px' } });
    if (lifted.length) {
      const sel = h('select', { class: 'num', style: { textAlign: 'left', padding: '0 12px' }, 'aria-label': 'Übung', onchange: e => { strengthId = e.target.value; rerender(); } }, lifted.map(e => h('option', { value: e.id }, e.name)));
      sel.value = strengthId;
      strControls.append(sel, segmented([{ value: 'kg', label: 'Höchstgewicht' }, { value: 'rm', label: 'Geschätztes 1RM' }], metric, v => { metric = v; rerender(); }));
      const ser = st.strengthSeries(strengthId, from).filter(p => p[metric] != null);
      if (!hasChart) strBody.append(note('Diagramme konnten nicht geladen werden.'));
      else if (!ser.length) strBody.append(note('Keine Daten im gewählten Zeitraum.'));
      else {
        const { cv, box } = canvasBox(); strBody.append(box);
        const opt = baseOptions();
        opt.plugins.tooltip.callbacks = { title: i => fmtDate(ser[i[0].dataIndex].date), label: c => `${metric === 'kg' ? 'Höchstgewicht' : '1RM (geschätzt)'}: ${fmtNum(c.parsed.y, 1)} kg` };
        mount(queue, cv, { type: 'line', data: { labels: ser.map(p => shortDate(p.date, longRange)), datasets: [{ data: ser.map(p => p[metric]), borderColor: css('--c-kraft'), backgroundColor: css('--c-kraft'), tension: 0.3, pointRadius: 4, borderWidth: 2.5 }] }, options: opt });
      }
    } else strBody.append(note('Noch keine Kraft-Einträge mit Gewicht.'));
    const strCard = chartCard('Kraftentwicklung', 'Epley: 1RM = Gewicht × (1 + Wdh/30)', strControls, strBody);

    /* 3+4) Wochen-Diagramme */
    const weekly = (title, sub, pick, color, fmt) => {
      const data = st.weeklyTotals(from, pick), body = h('div');
      if (!hasChart) body.append(note('Diagramme konnten nicht geladen werden.'));
      else if (!data || !data.values.some(v => v > 0)) body.append(note('Keine Daten im gewählten Zeitraum.'));
      else {
        const { cv, box } = canvasBox(); body.append(box);
        const opt = baseOptions();
        opt.scales.y.beginAtZero = true;
        opt.plugins.tooltip.callbacks = { title: i => `Woche ab ${fmtDate(data.labels[i[0].dataIndex])}`, label: c => fmt(c.parsed.y) };
        mount(queue, cv, { type: 'bar', data: { labels: data.labels.map(d => shortDate(d, longRange)), datasets: [{ data: data.values, backgroundColor: color, borderRadius: 6, maxBarThickness: 28 }] }, options: opt });
      }
      return chartCard(title, sub, null, body);
    };
    const volCard = weekly('Trainingsvolumen pro Woche', 'Sätze × Wiederholungen × Gewicht (ohne Aufwärmsätze)', st.sessionVolume, css('--c-kraft'), v => `${fmtNum(v)} kg`);
    const thrCard = weekly('Würfe pro Woche', 'Alle Würfe im Training', st.sessionThrows, css('--c-wurf'), v => `${fmtNum(v)} Würfe`);

    /* 5) Kategorien */
    const counts = st.categoryCounts(from), keys = Object.keys(counts).filter(k => CATS[k]);
    const catBody = h('div');
    if (!hasChart) catBody.append(note('Diagramme konnten nicht geladen werden.'));
    else if (!keys.length) catBody.append(note('Keine Daten im gewählten Zeitraum.'));
    else {
      const { cv, box } = canvasBox(); catBody.append(box);
      const opt = { responsive: true, maintainAspectRatio: false, cutout: '62%', animation: { duration: 450 }, plugins: { legend: { position: 'bottom', labels: { color: css('--text2'), usePointStyle: true, boxWidth: 8 } }, tooltip: { callbacks: { label: c => `${c.label}: ${c.parsed}` } } } };
      mount(queue, cv, { type: 'doughnut', data: { labels: keys.map(k => CATS[k].label), datasets: [{ data: keys.map(k => counts[k]), backgroundColor: keys.map(k => css('--c-' + k)), borderWidth: 0, spacing: 2 }] }, options: opt });
    }
    const catCard = chartCard('Verteilung der Kategorien', 'Anzahl Übungen (und Wettkämpfe) im Zeitraum', null, catBody);

    /* Verlauf pro Übung */
    const hist = st.exercisesWithHistory();
    const histSection = h('div', {}, h('div', { class: 'section-title' }, 'Verlauf pro Übung'),
      hist.length ? h('div', { class: 'group' }, hist.map(e => h('button', { class: 'row', style: { width: '100%', textAlign: 'left' }, onclick: () => openExerciseHistory(e.id, e.name) },
        h('span', { class: 'dot', style: { '--c': CATS[e.category]?.color } }), h('div', { class: 'lbl' }, h('div', { style: { fontWeight: 600 } }, e.name), h('div', { class: 'sub' }, `${e.n} ${e.n === 1 ? 'Eintrag' : 'Einträge'}`)), icon('chevR', 18))))
        : h('div', { class: 'card' }, note('Noch keine Übungen mit Einträgen.')));

    el.replaceChildren(
      h('div', { class: 'page-head' }, h('h1', {}, 'Statistik')),
      kpis, recSection,
      h('div', { class: 'section-title' }, 'Fortschritt'),
      segmented(RANGES, range, v => { range = v; rerender(); }),
      h('div', { style: { height: '12px' } }),
      throwCard, strCard, volCard, thrCard, catCard, histSection);
    queue.forEach(fn => fn());      // Diagramme erst zeichnen, wenn die Canvas im DOM hängen
  },
};
