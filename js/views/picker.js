// picker.js – Übung aus der Bibliothek auswählen (Suche, Kategorie-Filter, Favoriten oben)

import { h, icon, openSheet, toast } from '../ui.js';
import { S, saveItem } from '../state.js';
import { CATS, TYPES } from '../meta.js';
import { openExerciseForm } from './library.js';

/** onPick(exercise) wird pro angetippter Übung aufgerufen; das Sheet bleibt offen (Mehrfachauswahl). */
export function openExercisePicker(onPick) {
  openSheet({
    title: 'Übung hinzufügen', full: true,
    build(api) {
      let q = '', cat = 'all';
      const search = h('input', { type: 'search', placeholder: 'Übung suchen …', class: 'num', style: { textAlign: 'left', padding: '0 14px', fontWeight: 500 }, oninput: e => { q = e.target.value.trim().toLowerCase(); draw(); } });
      const chips = h('div', { class: 'chips' });
      const list = h('div', { class: 'group' });
      const drawChips = () => chips.replaceChildren(
        ...[['all', 'Alle', null], ...['wurf', 'kraft', 'zirkel', 'laufen', 'dehnen'].map(k => [k, CATS[k].label, CATS[k].color])].map(([k, label, color]) =>
          h('button', { class: 'chip' + (cat === k ? ' on' : ''), style: color ? { '--c': color } : {}, onclick: () => { cat = k; drawChips(); draw(); } }, label)));
      const draw = () => {
        const items = S.exercises
          .filter(e => (cat === 'all' || e.category === cat) && (!q || e.name.toLowerCase().includes(q)))
          .sort((a, b) => (b.favorite - a.favorite) || a.name.localeCompare(b.name, 'de'));
        list.replaceChildren(...items.map(e => h('div', { class: 'row' },
          h('button', { class: 'lbl', style: { textAlign: 'left', minHeight: '44px' }, onclick: () => { onPick(e); toast(`${e.name} hinzugefügt`); } },
            h('div', { style: { display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 600 } }, h('span', { class: 'dot', style: { '--c': CATS[e.category]?.color } }), e.name),
            h('div', { class: 'sub' }, `${TYPES[e.type]?.label || ''}`)),
          h('button', { class: 'icon-btn' + (e.favorite ? '' : ' plain'), 'aria-label': 'Favorit', style: e.favorite ? { color: 'var(--c-wurf)' } : {}, onclick: async () => { e.favorite = !e.favorite; await saveItem('exercises', e); draw(); } }, icon('star', 22, e.favorite)))));
        if (!items.length) list.replaceChildren(h('div', { class: 'empty' }, h('p', {}, 'Keine Übung gefunden.')));
      };
      api.body.append(search, h('div', { style: { height: '8px' } }), chips, list);
      api.foot(h('div', { style: { display: 'flex', gap: '10px', width: '100%' } },
        h('button', { class: 'btn', style: { flex: 1 }, onclick: () => openExerciseForm(null, lib => { onPick(lib); toast(`${lib.name} hinzugefügt`); }) }, icon('plus', 19), 'Neue Übung'),
        h('button', { class: 'btn primary', style: { flex: 1 }, onclick: () => api.close(true) }, 'Fertig')));
      drawChips(); draw();
    },
  });
}
