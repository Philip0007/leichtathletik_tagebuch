// session.js – Training anlegen/bearbeiten (Bottom Sheet) + Kopieren von anderen Tagen

import { h, icon, openSheet, actionSheet, confirmDialog, toast, numInput, row } from '../ui.js';
import { S, saveItem, removeItem } from '../state.js';
import { uid } from '../db.js';
import { fmtDate, fmtDateLong, todayISO } from '../format.js';
import { CATS, FEELINGS, FEELING_LABELS, TYPES, defaultData, sessionCats, summarize } from '../meta.js';
import { openExercisePicker } from './picker.js';
import { openExerciseEditor } from './exerciseEditors.js';
import { detectNewRecords } from '../stats.js';
import { celebrate } from '../confetti.js';
import { openTemplatePicker, exercisesFromTemplate, saveAsTemplate } from './templates.js';

const clone = o => JSON.parse(JSON.stringify(o));

export function newDraft(date) {
  return { id: uid(), date, time: '', durationMin: null, feeling: null, location: '', title: '', notes: '', exercises: [], createdAt: Date.now() };
}
/** Kopie eines Trainings für ein anderes Datum (Ergebnisse von Würfen werden geleert) */
export function cloneSessionForDate(src, date) {
  const d = clone(src);
  Object.assign(d, { id: uid(), date, createdAt: Date.now() });
  delete d.updatedAt;
  d.exercises.forEach(e => { e.id = uid(); if (e.type === 'throw') e.data.throws = []; });
  return d;
}
export function newExercise(lib) {
  return { id: uid(), exerciseId: lib.id, name: lib.name, type: lib.type, category: lib.category, discipline: lib.discipline || null, note: '', data: defaultData(lib.type, S.settings) };
}

/** Liste der letzten Trainings zum Kopieren */
export function openCopyPicker(onPick) {
  openSheet({
    title: 'Training kopieren', full: true,
    build(api) {
      const items = [...S.sessions].sort((a, b) => (b.date + (b.time || '')).localeCompare(a.date + (a.time || ''))).slice(0, 80);
      if (!items.length) { api.body.append(h('div', { class: 'empty' }, h('h3', {}, 'Noch nichts zum Kopieren'), h('p', {}, 'Sobald du Trainings gespeichert hast, kannst du sie hier wiederverwenden.'))); return; }
      api.body.append(h('div', { class: 'group' }, items.map(s => h('button', { class: 'row', style: { width: '100%', textAlign: 'left' }, onclick: async () => { await api.close(true); onPick(s); } },
        h('div', { class: 'lbl' }, h('div', { style: { fontWeight: 600 } }, s.title || 'Training'), h('div', { class: 'sub' }, `${fmtDate(s.date)} · ${s.exercises.length} Übungen`)),
        h('div', { class: 'dots', style: { height: 'auto' } }, sessionCats(s).map(c => h('i', { style: { '--c': CATS[c].color } })))))));
    },
  });
}

/**
 * Öffnet den Session-Editor.
 * opts: { id } bestehendes Training | { draft } fertiger (ungespeicherter) Entwurf | { date } neues Training
 */
export function openSessionEditor(opts = {}) {
  const existing = opts.id ? S.sessions.find(s => s.id === opts.id) : null;
  const draft = existing ? clone(existing) : (opts.draft || newDraft(opts.date || todayISO()));
  const isNew = !existing;
  const initial = opts.draft ? '' : JSON.stringify(draft);       // Entwurf mit Inhalt gilt sofort als „geändert“
  const dirty = () => JSON.stringify(draft) !== initial;

  openSheet({
    title: isNew ? 'Neues Training' : 'Training', full: true,
    beforeClose: () => (dirty() ? confirmDialog({ title: 'Änderungen verwerfen?', message: 'Dieses Training ist noch nicht gespeichert.', confirmText: 'Verwerfen', danger: true }) : true),
    build(api) {
      const dateLabel = h('div', { class: 'sub', style: { margin: '0 6px 10px', fontSize: '15px' } }, fmtDateLong(draft.date));
      const list = h('div');

      /* --- Kopfdaten --- */
      const dateIn = h('input', { type: 'date', value: draft.date, 'aria-label': 'Datum', onchange: e => { if (e.target.value) { draft.date = e.target.value; dateLabel.textContent = fmtDateLong(draft.date); } } });
      const timeIn = h('input', { type: 'time', value: draft.time, 'aria-label': 'Uhrzeit', onchange: e => { draft.time = e.target.value; } });
      const feel = h('div', { class: 'feel' });
      const drawFeel = () => feel.replaceChildren(...FEELINGS.map((f, i) =>
        h('button', { type: 'button', class: draft.feeling === i + 1 ? 'on' : '', 'aria-label': FEELING_LABELS[i], onclick: () => { draft.feeling = draft.feeling === i + 1 ? null : i + 1; drawFeel(); } }, f)));
      drawFeel();
      const place = h('input', { type: 'text', value: draft.location, placeholder: 'z. B. Halle', list: 'places', onchange: null, oninput: e => { draft.location = e.target.value; } });
      const places = h('datalist', { id: 'places' }, ['Halle', 'Platz', 'Kraftraum', 'Wurfplatz'].map(p => h('option', { value: p })));
      const titleIn = h('input', { type: 'text', value: draft.title, placeholder: 'optional', oninput: e => { draft.title = e.target.value; } });

      api.body.append(
        dateLabel,
        h('div', { class: 'group' },
          row('Datum', dateIn), row('Uhrzeit', timeIn),
          row('Dauer (Min)', numInput({ value: draft.durationMin, placeholder: '–', cls: 'num', onChange: v => { draft.durationMin = v; } })),
          row('Titel', titleIn), row('Ort', place),
          h('div', { class: 'row stack' }, h('div', { class: 'sub' }, 'Gesamtgefühl'), feel)),
        places,
        h('div', { class: 'section-title' }, 'Übungen'),
        list,
        h('div', { style: { display: 'flex', gap: '8px', marginTop: '4px', flexWrap: 'wrap' } },
          h('button', { class: 'btn primary', style: { flex: '1 1 100%' }, onclick: () => openExercisePicker(lib => { draft.exercises.push(newExercise(lib)); drawList(); }) }, icon('plus', 20), 'Übung hinzufügen'),
          h('button', { class: 'btn', style: { flex: '1 1 100%' }, onclick: () => openTemplatePicker(t => {
            draft.exercises.push(...exercisesFromTemplate(t, draft.date));
            if (!draft.title) draft.title = t.name;
            titleIn.value = draft.title;
            drawList(); toast('Vorlage geladen – Werte vom letzten Mal sind vorausgefüllt');
          }) }, icon('template', 20), 'Aus Vorlage laden'),
          h('button', { class: 'btn', style: { flex: '1 1 100%' }, onclick: () => openCopyPicker(src => {
            const c = cloneSessionForDate(src, draft.date);
            draft.exercises.push(...c.exercises);
            if (!draft.title) draft.title = c.title;
            if (!draft.location) draft.location = c.location;
            drawList(); toast('Training kopiert');
          }) }, icon('copy', 20), 'Training von anderem Tag kopieren')),
        h('div', { class: 'section-title' }, 'Notizen'),
        h('div', { class: 'group' }, h('div', { class: 'row stack' }, h('textarea', { class: 'area', placeholder: 'Wie lief es? Was fällt dir auf?', value: draft.notes, oninput: e => { draft.notes = e.target.value; } }))));

      /* --- Übungsliste (Reihenfolge per Pfeilen) --- */
      function drawList() {
        list.replaceChildren(...draft.exercises.map((ex, i) => {
          const move = d => { const j = i + d; [draft.exercises[i], draft.exercises[j]] = [draft.exercises[j], draft.exercises[i]]; drawList(); };
          return h('div', { class: 'ex-row', style: { '--c': CATS[ex.category]?.color } },
            h('button', { class: 'body', onclick: () => openExerciseEditor(ex, drawList, () => ({ date: draft.date, sessionId: draft.id })) }, h('div', { class: 'nm' }, ex.name), h('div', { class: 'sm' }, summarize(ex))),
            h('div', { class: 'mv' },
              h('button', { 'aria-label': 'Nach oben', disabled: i === 0, onclick: () => move(-1) }, icon('up', 18)),
              h('button', { 'aria-label': 'Nach unten', disabled: i === draft.exercises.length - 1, onclick: () => move(1) }, icon('down', 18))),
            h('button', { class: 'more', 'aria-label': 'Mehr', onclick: () => actionSheet(ex.name, [
              { label: 'Duplizieren', icon: 'copy', onClick: () => { const c = clone(ex); c.id = uid(); draft.exercises.splice(i + 1, 0, c); drawList(); } },
              { label: 'Löschen', icon: 'trash', danger: true, onClick: async () => {
                if (await confirmDialog({ title: 'Übung löschen?', message: `„${ex.name}“ aus diesem Training entfernen?`, confirmText: 'Löschen', danger: true })) { draft.exercises.splice(i, 1); drawList(); }
              } },
            ]) }, icon('more', 20)));
        }));
        if (!draft.exercises.length) list.append(h('div', { class: 'card', style: { color: 'var(--text2)', textAlign: 'center', marginBottom: '10px' } }, 'Noch keine Übung. Füge unten die erste hinzu.'));
      }
      drawList();

      /* --- Menü + Speichern --- */
      api.left(h('button', { class: 'icon-btn', 'aria-label': 'Mehr', onclick: () => actionSheet('Training', [
        { label: 'Als Vorlage speichern', icon: 'template', onClick: () => saveAsTemplate(draft) },
        ...(isNew ? [] : [
          { label: 'Duplizieren', icon: 'copy', onClick: () => { const c = cloneSessionForDate(draft, draft.date); api.close(true); openSessionEditor({ draft: c }); } },
          { label: 'Training löschen', icon: 'trash', danger: true, onClick: async () => {
            if (await confirmDialog({ title: 'Training löschen?', message: 'Das Training und alle Einträge darin werden entfernt.', confirmText: 'Löschen', danger: true })) { await removeItem('sessions', draft.id); api.close(true); toast('Training gelöscht'); }
          } },
        ]),
      ]) }, icon('more', 22)));
      api.foot(h('button', { class: 'btn primary block', onclick: async () => {
        if (!draft.date) { toast('Bitte ein Datum wählen'); return; }
        const records = detectNewRecords({ session: draft });   // vor dem Speichern prüfen
        await saveItem('sessions', draft);
        api.close(true); toast('Training gespeichert ✓');
        if (records.length) setTimeout(() => celebrate(records), 450);
      } }, 'Speichern'));
    },
  });
}
