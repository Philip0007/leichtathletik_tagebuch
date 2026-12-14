// exerciseEditors.js – Eingabemasken je Übungstyp (Kraft, Würfe, Zirkel, Laufen, Dehnen).
// Jeder Editor bearbeitet ex.data direkt; beim Schließen ruft das Sheet onChange() auf,
// damit die Session-Liste ihre Kurzbeschreibung neu zeichnet.

import { h, icon, openSheet, numInput, stepper, segmented, toast } from '../ui.js';
import { S, lastEntryFor } from '../state.js';
import { startRest, openRestTimer, fmtClock } from '../timer.js';
import { fmtDate, fmtMeters, fmtNum } from '../format.js';
import { avgOf, bestOf, disciplineOf, setsText, summarize, validThrows } from '../meta.js';

const clone = o => JSON.parse(JSON.stringify(o));
const lab = (text, el) => h('label', { class: 'lab' }, h('span', {}, text), el);

/** ctx() liefert { date, sessionId } der Session (für „Letztes Mal“) */
export function openExerciseEditor(ex, onChange, ctx = () => ({})) {
  openSheet({
    title: ex.name, full: true, onClose: onChange,
    build(api) {
      const c = ctx();
      const last = lastEntryFor(ex.exerciseId, c.date, c.sessionId);
      const main = h('div');
      const draw = () => main.replaceChildren(EDITORS[ex.type]?.(ex) ?? h('div'));
      if (last) api.body.append(lastCard(ex, last, () => { draw(); toast('Werte übernommen'); }));
      api.body.append(
        main,
        h('div', { class: 'section-title' }, 'Notiz zur Übung'),
        h('div', { class: 'group' }, h('div', { class: 'row stack' },
          h('textarea', { class: 'area', placeholder: 'z. B. Technik, Schmerzen, Gefühl …', value: ex.note || '', oninput: e => { ex.note = e.target.value; } }))));
      draw();
      api.foot(h('button', { class: 'btn primary block', onclick: () => api.close(true) }, 'Fertig'));
    },
  });
}

/* ---------- „Letztes Mal“ ---------- */
function lastText(e) {
  if (e.type === 'strength') return setsText(e.data.sets) || 'keine Sätze';
  if (e.type === 'throw') return summarize(e);
  return summarize(e);
}
function lastCard(ex, last, onApply) {
  const apply = () => {
    const src = clone(last.ex.data);
    if (ex.type === 'throw') Object.assign(ex.data, { implementKg: src.implementKg, variant: src.variant, turns: src.turns, swings: src.swings }); // Würfe nicht übernehmen
    else ex.data = src;
    onApply();
  };
  return h('div', { class: 'lastcard' },
    h('div', { class: 'lc-text' }, h('b', {}, `Letztes Mal · ${fmtDate(last.date)}`), h('div', {}, lastText(last.ex))),
    h('button', { class: 'btn small', onclick: apply }, 'Übernehmen'));
}

/* ---------- Zeitfeld Min:Sek ---------- */
function durationInput(sec, onChange) {
  let m = sec != null ? Math.floor(sec / 60) : null, s = sec != null ? sec % 60 : null;
  const emit = () => onChange(m == null && s == null ? null : (m || 0) * 60 + (s || 0));
  return h('div', { class: 'dur' },
    numInput({ value: m, placeholder: 'Min', label: 'Minuten', onChange: v => { m = v; emit(); } }), h('span', {}, ':'),
    numInput({ value: s, placeholder: 'Sek', label: 'Sekunden', onChange: v => { s = v; emit(); } }));
}

/* ======================= KRAFT ======================= */
function strengthEditor(ex) {
  const d = ex.data; d.step = d.step || 2.5;
  const list = h('div');
  const draw = () => {
    let n = 0;
    list.replaceChildren(...d.sets.map((s, i) => {
      if (!s.warmup) n++;
      const no = s.warmup ? 'W' : String(n);
      const rpe = h('select', { 'aria-label': 'RPE', onchange: e => { s.rpe = e.target.value ? Number(e.target.value) : null; } },
        h('option', { value: '' }, 'RPE –'), ...Array.from({ length: 10 }, (_, k) => h('option', { value: k + 1 }, `RPE ${k + 1}`)));
      rpe.value = s.rpe ?? '';
      return h('div', { class: 'setcard' + (s.warmup ? ' warm' : '') },
        h('div', { class: 'set-top' },
          h('span', { class: 'set-no' }, no),
          h('button', { type: 'button', class: 'chip' + (s.warmup ? ' on' : ''), onclick: () => { s.warmup = !s.warmup; draw(); } }, 'Aufwärmen'),
          rpe,
          h('button', { class: 'icon-btn plain', 'aria-label': 'Satz löschen', onclick: () => { d.sets.splice(i, 1); draw(); } }, icon('trash', 19))),
        h('div', { class: 'set-grid' },
          lab('Gewicht (kg)', stepper({ value: s.kg, step: () => d.step, decimals: 2, max: 1000, label: 'Gewicht', onChange: v => { s.kg = v; } })),
          lab('Wiederholungen', stepper({ value: s.reps, step: 1, label: 'Wiederholungen', max: 999, onChange: v => { s.reps = v; } }))));
    }));
    if (!d.sets.length) list.append(h('div', { class: 'card', style: { textAlign: 'center', color: 'var(--text2)', marginBottom: '10px' } }, 'Noch kein Satz.'));
  };
  const addSet = copy => {
    const prev = d.sets[d.sets.length - 1];
    d.sets.push(copy && prev ? { ...prev, warmup: false } : { kg: null, reps: null, warmup: false, rpe: null });
    draw();
    list.lastElementChild?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  };
  const el = h('div', {},
    h('div', { class: 'section-title' }, 'Gewichtsschritt'),
    segmented([{ value: 1.25, label: '1,25 kg' }, { value: 2.5, label: '2,5 kg' }], d.step, v => { d.step = v; }),
    h('div', { class: 'section-title' }, 'Sätze'),
    list,
    h('div', { class: 'btn-row' },
      h('button', { class: 'btn', onclick: () => addSet(true) }, icon('copy', 19), 'Satz kopieren'),
      h('button', { class: 'btn primary', onclick: () => addSet(false) }, icon('plus', 19), 'Neuer Satz')),
    h('button', { class: 'btn block', style: { marginTop: '10px' }, onclick: () => { startRest(); openRestTimer(); } }, icon('timer', 20), `Pause starten (${fmtClock(S.settings.restSeconds || 120)})`));
  draw();
  return el;
}

/* ======================= WÜRFE ======================= */
function throwEditor(ex) {
  const d = ex.data, disc = disciplineOf(ex);
  const list = h('div');
  const stat = h('div', { class: 'stats3' });
  const noteOpen = new WeakSet();
  const updStats = () => {
    const v = validThrows(d), best = bestOf(d.throws), avg = avgOf(v);
    stat.replaceChildren(
      h('div', {}, h('small', {}, 'Beste'), h('b', {}, fmtMeters(best))),
      h('div', {}, h('small', {}, 'Ø Weite'), h('b', {}, fmtMeters(avg))),
      h('div', {}, h('small', {}, 'Gültig'), h('b', {}, `${v.length}/${d.throws.length}`)));
  };
  const inputs = [];
  const addThrow = () => { d.throws.push({ distance: null, foul: false, note: '' }); draw(); inputs[inputs.length - 1]?.focus(); };
  function draw() {
    inputs.length = 0;
    list.replaceChildren(...d.throws.map((t, i) => {
      const inp = numInput({ value: t.distance, decimals: 2, placeholder: 'Weite in m', label: `Wurf ${i + 1}`, onChange: v => { t.distance = v; updStats(); } });
      inp.addEventListener('keydown', e => { if (e.key === 'Enter' && i === d.throws.length - 1) { e.preventDefault(); addThrow(); } });
      inputs.push(inp);
      const showNote = !!t.note || noteOpen.has(t);
      return h('div', { class: 'throw' },
        h('div', { class: 'attempt t5' + (t.foul ? ' invalid' : '') },
          h('span', { class: 'no' }, `${i + 1}.`), inp,
          h('button', { type: 'button', class: 'foul' + (t.foul ? ' on' : ''), 'aria-label': 'Ungültig', onclick: () => { t.foul = !t.foul; draw(); updStats(); } }, '✗'),
          h('button', { type: 'button', class: 'foul notebtn' + (t.note ? ' has' : ''), 'aria-label': 'Notiz', onclick: () => { noteOpen.has(t) ? noteOpen.delete(t) : noteOpen.add(t); draw(); } }, '✎'),
          h('button', { class: 'icon-btn plain', 'aria-label': 'Wurf löschen', onclick: () => { d.throws.splice(i, 1); draw(); updStats(); } }, icon('close', 18))),
        showNote ? h('input', { type: 'text', class: 'num throw-note', placeholder: 'Notiz, z. B. zu früh abgeworfen', value: t.note || '', oninput: e => { t.note = e.target.value; } }) : null);
    }));
    if (!d.throws.length) list.append(h('div', { class: 'card', style: { textAlign: 'center', color: 'var(--text2)', marginBottom: '10px' } }, 'Noch kein Wurf – los geht’s!'));
  }

  /* Gerät */
  const kgSeg = h('div', { class: 'seg' });
  const freeKg = numInput({ value: d.implementKg, decimals: 2, trim: true, placeholder: 'kg', label: 'Gerätegewicht', onChange: v => { d.implementKg = v; drawKg(); } });
  function drawKg() {
    kgSeg.replaceChildren(...[3, 4].map(kg => h('button', { type: 'button', class: d.implementKg === kg ? 'on' : '', onclick: () => { d.implementKg = kg; freeKg.value = fmtNum(kg); drawKg(); } }, `${kg} kg`)));
  }
  drawKg();

  /* Technik */
  let tech;
  if (disc === 'kugel') {
    tech = segmented(['Standstoß', 'Angleiten', 'Drehstoß'].map(v => ({ value: v, label: v })), d.variant, v => { d.variant = v; });
  } else if (disc === 'hammer') {
    tech = h('div', { class: 'set-grid' },
      lab('Drehungen', stepper({ value: d.turns, step: 1, max: 6, label: 'Drehungen', onChange: v => { d.turns = v; } })),
      lab('Vorschwünge', stepper({ value: d.swings, step: 1, max: 6, label: 'Vorschwünge', onChange: v => { d.swings = v; } })));
  } else {
    tech = h('input', { type: 'text', class: 'num', style: { textAlign: 'left', padding: '0 14px', fontWeight: 500 }, placeholder: 'Variante (z. B. Rotation, beidarmig)', value: d.variant || '', oninput: e => { d.variant = e.target.value; } });
  }

  const el = h('div', {},
    h('div', { class: 'section-title' }, 'Gerätegewicht'),
    h('div', { class: 'gear' }, kgSeg, h('div', { style: { width: '96px' } }, freeKg)),
    h('div', { class: 'section-title' }, 'Technik'), tech,
    h('div', { class: 'section-title' }, 'Würfe'),
    list,
    h('button', { class: 'btn primary block', onclick: addThrow }, icon('plus', 19), 'Wurf hinzufügen'),
    h('div', { class: 'section-title' }, 'Auswertung'), stat);
  draw(); updStats();
  return el;
}

/* ======================= ZIRKEL ======================= */
function circuitEditor(ex) {
  const d = ex.data;
  const list = h('div');
  const draw = () => {
    list.replaceChildren(...d.stations.map((s, i) => h('div', { class: 'setcard' },
      h('div', { class: 'set-top' },
        h('span', { class: 'set-no' }, String(i + 1)),
        h('input', { type: 'text', class: 'num', style: { textAlign: 'left', padding: '0 12px', fontWeight: 500, flex: 1 }, placeholder: 'Station, z. B. Liegestütze', value: s.name, oninput: e => { s.name = e.target.value; } }),
        h('button', { class: 'icon-btn plain', 'aria-label': 'Station löschen', onclick: () => { d.stations.splice(i, 1); draw(); } }, icon('trash', 19))),
      h('div', { class: 'set-grid' },
        segmented([{ value: 'reps', label: 'Wdh.' }, { value: 'time', label: 'Sekunden' }], s.mode, v => { s.mode = v; }),
        stepper({ value: s.value, step: () => (s.mode === 'time' ? 5 : 1), label: 'Wert', onChange: v => { s.value = v; } })))));
    if (!d.stations.length) list.append(h('div', { class: 'card', style: { textAlign: 'center', color: 'var(--text2)', marginBottom: '10px' } }, 'Noch keine Station.'));
  };
  const el = h('div', {},
    h('div', { class: 'section-title' }, 'Ablauf'),
    h('div', { class: 'set-grid3' },
      lab('Runden', stepper({ value: d.rounds, step: 1, max: 30, label: 'Runden', onChange: v => { d.rounds = v; } })),
      lab('Belastung (s)', stepper({ value: d.workSec, step: 5, max: 900, label: 'Belastung', onChange: v => { d.workSec = v; } })),
      lab('Pause (s)', stepper({ value: d.restSec, step: 5, max: 900, label: 'Pause', onChange: v => { d.restSec = v; } }))),
    h('div', { class: 'section-title' }, 'Stationen'), list,
    h('button', { class: 'btn primary block', onclick: () => { d.stations.push({ name: '', mode: 'reps', value: null }); draw(); } }, icon('plus', 19), 'Station hinzufügen'));
  draw();
  return el;
}

/* ======================= LAUFEN / AUFWÄRMEN ======================= */
const RUN_KINDS = ['Einlaufen', 'Sprints', 'Steigerungen', 'Lauf-ABC'];
function runEditor(ex) {
  const d = ex.data;
  const kinds = h('div', { class: 'chips' });
  const drawKinds = () => kinds.replaceChildren(...RUN_KINDS.map(k => h('button', { type: 'button', class: 'chip' + (d.kind === k ? ' on' : ''), style: { '--c': 'var(--c-laufen)' }, onclick: () => { d.kind = k; drawKinds(); } }, k)));
  drawKinds();
  return h('div', {},
    h('div', { class: 'section-title' }, 'Art'), kinds,
    h('div', { class: 'section-title' }, 'Umfang'),
    h('div', { class: 'set-grid' },
      lab('Wiederholungen', stepper({ value: d.reps, step: 1, max: 99, label: 'Wiederholungen', onChange: v => { d.reps = v; } })),
      lab('Distanz', h('div', { class: 'dist' }, numInput({ value: d.distance, decimals: 2, placeholder: '–', label: 'Distanz', onChange: v => { d.distance = v; } }),
        segmented([{ value: 'm', label: 'm' }, { value: 'km', label: 'km' }], d.unit, v => { d.unit = v; })))),
    h('div', { class: 'section-title' }, 'Dauer (Min : Sek)'), durationInput(d.durationSec, v => { d.durationSec = v; }));
}

/* ======================= DEHNEN / MOBILITY ======================= */
function stretchEditor(ex) {
  const d = ex.data;
  return h('div', {},
    h('div', { class: 'section-title' }, 'Dauer (Min : Sek)'), durationInput(d.durationSec, v => { d.durationSec = v; }),
    h('div', { class: 'section-title' }, 'Seite'),
    segmented([{ value: 'links', label: 'Links' }, { value: 'rechts', label: 'Rechts' }, { value: 'beide', label: 'Beide' }], d.side, v => { d.side = v; }));
}

const EDITORS = { strength: strengthEditor, throw: throwEditor, circuit: circuitEditor, run: runEditor, stretch: stretchEditor };
