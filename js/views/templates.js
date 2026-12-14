// templates.js – Vorlagen: Training als Vorlage speichern, Vorlage auswählen, Training daraus bauen.
// Beim Start aus einer Vorlage werden die Werte vom letzten Mal vorausgefüllt (Würfe bleiben leer).

import { h, icon, openSheet, toast, emptyState } from '../ui.js';
import { S, saveItem, lastEntryFor } from '../state.js';
import { uid } from '../db.js';
import { CATS, sessionCats } from '../meta.js';

const clone = o => JSON.parse(JSON.stringify(o));

/** Fragt einen Namen ab (kleines Sheet mit Textfeld) */
export function promptName({ title, value = '', placeholder = 'Name', okText = 'Speichern', onSave }) {
  openSheet({
    title,
    build(api) {
      const inp = h('input', { type: 'text', class: 'num', style: { textAlign: 'left', padding: '0 14px', fontWeight: 500 }, placeholder, value, maxLength: 60, enterkeyhint: 'done' });
      const ok = async () => {
        const v = inp.value.trim();
        if (!v) { toast('Bitte einen Namen eingeben'); return; }
        await api.close(true); onSave(v);
      };
      inp.addEventListener('keydown', e => { if (e.key === 'Enter') ok(); });
      api.body.append(inp);
      api.foot(h('button', { class: 'btn primary block', onclick: ok }, okText));
      setTimeout(() => inp.focus(), 380);
    },
  });
}

/** Speichert die Übungen eines (Entwurfs-)Trainings als Vorlage */
export function saveAsTemplate(draft) {
  if (!draft.exercises.length) { toast('Füge zuerst Übungen hinzu'); return; }
  promptName({
    title: 'Als Vorlage speichern', value: draft.title || '', placeholder: 'z. B. Kraft Tag A',
    onSave: async name => {
      const exercises = clone(draft.exercises).map(e => { e.id = uid(); if (e.type === 'throw') e.data.throws = []; e.note = ''; return e; });
      await saveItem('templates', { id: uid(), name, exercises, createdAt: Date.now() });
      toast(`Vorlage „${name}“ gespeichert ✓`);
    },
  });
}

/** Übungsliste für ein neues Training aus einer Vorlage (mit Werten vom letzten Mal) */
export function exercisesFromTemplate(t, date) {
  return t.exercises.map(te => {
    const e = { id: uid(), exerciseId: te.exerciseId, name: te.name, type: te.type, category: te.category, discipline: te.discipline || null, note: '', data: clone(te.data) };
    const last = lastEntryFor(te.exerciseId, date, null);
    if (last) {
      if (e.type === 'throw') { const { implementKg, variant, turns, swings } = last.ex.data; Object.assign(e.data, { implementKg, variant, turns, swings }); }
      else e.data = clone(last.ex.data);
    }
    if (e.type === 'throw') e.data.throws = [];
    return e;
  });
}

/** Auswahl-Sheet; onPick(template) nachdem das Sheet geschlossen wurde */
export function openTemplatePicker(onPick) {
  openSheet({
    title: 'Vorlage wählen', full: true,
    build(api) {
      const items = [...S.templates].sort((a, b) => a.name.localeCompare(b.name, 'de'));
      if (!items.length) {
        api.body.append(h('div', { class: 'card' }, emptyState('Noch keine Vorlagen', 'Speichere ein Training über das Menü (⋯) als Vorlage – z. B. „Kraft Tag A“.')));
        return;
      }
      api.body.append(h('div', { class: 'group' }, items.map(t => {
        const cats = sessionCats(t);
        return h('button', { class: 'row', style: { width: '100%', textAlign: 'left', minHeight: '64px' }, onclick: async () => { await api.close(true); onPick(t); } },
          h('div', { class: 'lbl' },
            h('div', { style: { fontWeight: 700 } }, t.name),
            h('div', { class: 'sub' }, `${t.exercises.length} Übungen · ${t.exercises.map(e => e.name).slice(0, 3).join(', ')}${t.exercises.length > 3 ? ' …' : ''}`)),
          h('div', { class: 'dots', style: { height: 'auto' } }, cats.map(c => h('i', { style: { '--c': CATS[c].color } }))));
      })));
    },
  });
}
