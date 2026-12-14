// competition.js – Wettkampf eintragen: Name, Ort, Disziplin, Gerätegewicht, Versuche mit Weiten, Platzierung

import { h, icon, openSheet, actionSheet, confirmDialog, toast, numInput, segmented, row } from '../ui.js';
import { S, saveItem, removeItem } from '../state.js';
import { uid } from '../db.js';
import { fmtDateLong, fmtMeters, fmtNum, todayISO } from '../format.js';
import { bestOf } from '../meta.js';
import { detectNewRecords } from '../stats.js';
import { celebrate } from '../confetti.js';

const clone = o => JSON.parse(JSON.stringify(o));

export function openCompetitionEditor({ id, date } = {}) {
  const existing = id ? S.competitions.find(c => c.id === id) : null;
  const draft = existing ? clone(existing) : {
    id: uid(), date: date || todayISO(), name: '', location: '', discipline: 'kugel', otherName: '',
    implementKg: S.settings.implementKg ?? 4, attempts: [{ distance: null, foul: false }, { distance: null, foul: false }, { distance: null, foul: false }],
    place: null, notes: '', createdAt: Date.now(),
  };
  const initial = JSON.stringify(draft);
  const dirty = () => JSON.stringify(draft) !== initial;

  openSheet({
    title: existing ? 'Wettkampf' : 'Neuer Wettkampf', full: true,
    beforeClose: () => (dirty() ? confirmDialog({ title: 'Änderungen verwerfen?', message: 'Dieser Wettkampf ist noch nicht gespeichert.', confirmText: 'Verwerfen', danger: true }) : true),
    build(api) {
      const dateLabel = h('div', { class: 'sub', style: { margin: '0 6px 10px', fontSize: '15px' } }, fmtDateLong(draft.date));
      const attemptsEl = h('div');
      const bestVal = h('big', {}, '–');
      const updateBest = () => { bestVal.textContent = fmtMeters(bestOf(draft.attempts)); };

      const otherRow = row('Name der Disziplin', h('input', { type: 'text', value: draft.otherName, placeholder: 'z. B. Diskus', oninput: e => { draft.otherName = e.target.value; } }));
      const syncOther = () => { otherRow.style.display = draft.discipline === 'other' ? '' : 'none'; };

      const implementBtns = h('div', { class: 'seg' });
      const drawImplement = () => implementBtns.replaceChildren(...[3, 4].map(kg => h('button', { type: 'button', class: draft.implementKg === kg ? 'on' : '', onclick: () => { draft.implementKg = kg; drawImplement(); } }, `${kg} kg`)));
      drawImplement();

      function drawAttempts() {
        attemptsEl.replaceChildren(...draft.attempts.map((a, i) => h('div', { class: 'attempt' + (a.foul ? ' invalid' : '') },
          h('span', { class: 'no' }, `${i + 1}.`),
          numInput({ value: a.distance, decimals: 2, placeholder: 'Weite in m', onChange: v => { a.distance = v; updateBest(); } }),
          h('button', { class: 'foul' + (a.foul ? ' on' : ''), 'aria-label': 'Ungültig', type: 'button', onclick: () => { a.foul = !a.foul; drawAttempts(); updateBest(); } }, '✗'),
          h('button', { class: 'icon-btn plain', 'aria-label': 'Versuch entfernen', onclick: () => { draft.attempts.splice(i, 1); drawAttempts(); updateBest(); } }, icon('close', 18)))));
      }

      api.body.append(
        dateLabel,
        h('div', { class: 'group' },
          row('Datum', h('input', { type: 'date', value: draft.date, onchange: e => { if (e.target.value) { draft.date = e.target.value; dateLabel.textContent = fmtDateLong(draft.date); } } })),
          row('Wettkampf', h('input', { type: 'text', value: draft.name, placeholder: 'z. B. Hallenmeisterschaft', oninput: e => { draft.name = e.target.value; } })),
          row('Ort', h('input', { type: 'text', value: draft.location, placeholder: 'Stadt / Stadion', oninput: e => { draft.location = e.target.value; } })),
          h('div', { class: 'row stack' }, h('div', { class: 'sub' }, 'Disziplin'),
            segmented(Object.entries({ kugel: 'Kugel', hammer: 'Hammer', other: 'Andere' }).map(([value, label]) => ({ value, label })), draft.discipline, v => { draft.discipline = v; syncOther(); })),
          otherRow,
          h('div', { class: 'row stack' }, h('div', { class: 'sub' }, 'Gerätegewicht'),
            h('div', { style: { display: 'flex', gap: '10px', alignItems: 'center' } }, h('div', { style: { flex: 1 } }, implementBtns),
              h('div', { style: { width: '96px' } }, numInput({ value: draft.implementKg, decimals: 2, trim: true, placeholder: 'kg', onChange: v => { draft.implementKg = v; drawImplement(); } })))),
          row('Platzierung', numInput({ value: draft.place, placeholder: '–', onChange: v => { draft.place = v; } }))),
        h('div', { class: 'section-title' }, 'Versuche'),
        attemptsEl,
        h('button', { class: 'btn small', onclick: () => { draft.attempts.push({ distance: null, foul: false }); drawAttempts(); } }, icon('plus', 18), 'Versuch hinzufügen'),
        h('div', { class: 'bestbox' }, h('span', {}, '🏆 Beste Weite'), bestVal),
        h('div', { class: 'section-title' }, 'Notizen'),
        h('div', { class: 'group' }, h('div', { class: 'row stack' }, h('textarea', { class: 'area', placeholder: 'Wind, Form, Eindrücke …', value: draft.notes, oninput: e => { draft.notes = e.target.value; } }))));
      syncOther(); drawAttempts(); updateBest();

      if (existing) api.left(h('button', { class: 'icon-btn', 'aria-label': 'Mehr', onclick: () => actionSheet('Wettkampf', [
        { label: 'Wettkampf löschen', icon: 'trash', danger: true, onClick: async () => {
          if (await confirmDialog({ title: 'Wettkampf löschen?', message: 'Der Wettkampf mit allen Versuchen wird entfernt.', confirmText: 'Löschen', danger: true })) { await removeItem('competitions', draft.id); api.close(true); toast('Wettkampf gelöscht'); }
        } },
      ]) }, icon('more', 22)));

      api.foot(h('button', { class: 'btn primary block', onclick: async () => {
        draft.attempts = draft.attempts.filter(a => a.distance != null || a.foul);   // leere Zeilen weglassen
        const records = detectNewRecords({ competition: draft });
        await saveItem('competitions', draft);
        api.close(true); toast('Wettkampf gespeichert ✓');
        if (records.length) setTimeout(() => celebrate(records), 450);
      } }, 'Speichern'));
    },
  });
}
