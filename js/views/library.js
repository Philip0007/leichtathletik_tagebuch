// library.js – Tab „Übungen“: Übungsbibliothek (Suche, Filter, Favoriten, eigene Übungen) und Vorlagen

import { h, icon, openSheet, actionSheet, confirmDialog, toast, segmented, row } from '../ui.js';
import { S, saveItem, removeItem } from '../state.js';
import { uid } from '../db.js';
import { CATS, TYPES } from '../meta.js';
import { promptName, exercisesFromTemplate, openTemplatePicker } from './templates.js';
import { todayISO } from '../format.js';
import { openSessionEditor, newDraft } from './session.js';

let mode = 'exercises', q = '', cat = 'all';

/* ---------- Übung anlegen / bearbeiten ---------- */
export function openExerciseForm(existing, onSaved) {
  const draft = existing ? { ...existing } : { id: uid(), name: '', type: 'strength', category: 'kraft', discipline: null, description: '', favorite: false, builtin: false };
  openSheet({
    title: existing ? 'Übung bearbeiten' : 'Neue Übung', full: true,
    build(api) {
      const catChips = h('div', { class: 'chips', style: { flexWrap: 'wrap' } });
      const drawCats = () => catChips.replaceChildren(...['wurf', 'kraft', 'zirkel', 'laufen', 'dehnen'].map(k =>
        h('button', { type: 'button', class: 'chip' + (draft.category === k ? ' on' : ''), style: { '--c': CATS[k].color }, onclick: () => { draft.category = k; drawCats(); } }, CATS[k].label)));
      drawCats();
      const discRow = h('div', { class: 'row stack' }, h('div', { class: 'sub' }, 'Disziplin (für Technik-Felder und Statistik)'),
        segmented([{ value: 'none', label: 'Keine' }, { value: 'kugel', label: 'Kugel' }, { value: 'hammer', label: 'Hammer' }], draft.discipline || 'none', v => { draft.discipline = v === 'none' ? null : v; }));
      const syncDisc = () => { discRow.style.display = draft.type === 'throw' ? '' : 'none'; };
      const typeSeg = existing
        ? h('div', { class: 'sub', style: { padding: '2px 0' } }, `${TYPES[draft.type].label} (Typ kann nachträglich nicht geändert werden)`)
        : segmented(Object.entries(TYPES).map(([value, t]) => ({ value, label: t.label.split('/')[0] })), draft.type, v => { draft.type = v; draft.category = TYPES[v].cat; drawCats(); syncDisc(); });

      api.body.append(
        h('div', { class: 'group' },
          row('Name', h('input', { type: 'text', value: draft.name, placeholder: 'z. B. Kurzhantel-Rudern', autocomplete: 'off', oninput: e => { draft.name = e.target.value; } })),
          h('div', { class: 'row stack' }, h('div', { class: 'sub' }, 'Typ (bestimmt die Eingabefelder)'), typeSeg),
          discRow,
          h('div', { class: 'row stack' }, h('div', { class: 'sub' }, 'Kategorie (Farbe)'), catChips),
          h('div', { class: 'row stack' }, h('div', { class: 'sub' }, 'Beschreibung (optional)'),
            h('textarea', { class: 'area', placeholder: 'Ausführung, Hinweise …', value: draft.description || '', oninput: e => { draft.description = e.target.value; } }))));
      syncDisc();

      if (existing) api.left(h('button', { class: 'icon-btn', 'aria-label': 'Mehr', onclick: () => actionSheet(draft.name, [
        { label: 'Übung löschen', icon: 'trash', danger: true, onClick: async () => {
          const used = S.sessions.filter(s => s.exercises.some(e => e.exerciseId === draft.id)).length;
          if (await confirmDialog({ title: 'Übung löschen?', message: used ? `„${draft.name}“ wird aus der Bibliothek entfernt. Die ${used} Trainings, in denen sie vorkommt, bleiben unverändert.` : `„${draft.name}“ wird aus der Bibliothek entfernt.`, confirmText: 'Löschen', danger: true })) {
            await removeItem('exercises', draft.id); api.close(true); toast('Übung gelöscht');
          }
        } },
      ]) }, icon('more', 22)));

      api.foot(h('button', { class: 'btn primary block', onclick: async () => {
        draft.name = draft.name.trim();
        if (!draft.name) { toast('Bitte einen Namen eingeben'); return; }
        if (draft.type !== 'throw') draft.discipline = null;
        await saveItem('exercises', draft);
        // Name/Farbe in bestehenden Trainings und Vorlagen mitführen (dort steht eine Kopie)
        if (existing && (existing.name !== draft.name || existing.category !== draft.category || existing.discipline !== draft.discipline)) {
          const sync = e => { if (e.exerciseId === draft.id) { e.name = draft.name; e.category = draft.category; e.discipline = draft.discipline; return true; } return false; };
          for (const s of S.sessions) if (s.exercises.map(sync).some(Boolean)) await saveItem('sessions', s);
          for (const t of S.templates) if (t.exercises.map(sync).some(Boolean)) await saveItem('templates', t);
        }
        api.close(true); toast('Übung gespeichert ✓'); onSaved?.(draft);
      } }, 'Speichern'));
    },
  });
}

/* ---------- Vorlage starten ---------- */
export function startFromTemplate(t, date = todayISO()) {
  const d = newDraft(date);
  d.title = t.name;
  d.exercises = exercisesFromTemplate(t, date);
  openSessionEditor({ draft: d });
}

/* ---------- Ansicht ---------- */
export const libraryView = {
  render(el, rerender) {
    const list = h('div');
    const search = h('input', { type: 'search', class: 'num', placeholder: 'Übung suchen …', value: q, style: { textAlign: 'left', padding: '0 14px', fontWeight: 500 }, oninput: e => { q = e.target.value.trim().toLowerCase(); drawList(); } });
    const chips = h('div', { class: 'chips' }, [['all', 'Alle', null], ['fav', '★ Favoriten', 'var(--c-wurf)'], ...['wurf', 'kraft', 'zirkel', 'laufen', 'dehnen'].map(k => [k, CATS[k].label, CATS[k].color])]
      .map(([k, label, color]) => h('button', { class: 'chip' + (cat === k ? ' on' : ''), style: color ? { '--c': color } : {}, onclick: () => { cat = k; rerender(); } }, label)));

    function drawList() {
      const items = S.exercises
        .filter(e => (cat === 'all' || (cat === 'fav' ? e.favorite : e.category === cat)) && (!q || e.name.toLowerCase().includes(q)))
        .sort((a, b) => (b.favorite - a.favorite) || a.name.localeCompare(b.name, 'de'));
      list.replaceChildren(h('div', { class: 'group' }, items.length ? items.map(e => h('div', { class: 'row' },
        h('button', { class: 'lbl', style: { textAlign: 'left', minHeight: '46px' }, onclick: () => openExerciseForm(e) },
          h('div', { style: { display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 600 } }, h('span', { class: 'dot', style: { '--c': CATS[e.category]?.color } }), e.name, e.builtin ? null : h('span', { class: 'pill' }, 'eigene')),
          h('div', { class: 'sub' }, TYPES[e.type]?.label)),
        h('button', { class: 'icon-btn' + (e.favorite ? '' : ' plain'), 'aria-label': e.favorite ? 'Favorit entfernen' : 'Als Favorit markieren', style: e.favorite ? { color: 'var(--c-wurf)' } : {}, onclick: async () => { e.favorite = !e.favorite; await saveItem('exercises', e); } }, icon('star', 22, e.favorite))))
        : h('div', { class: 'empty' }, h('h3', {}, 'Nichts gefunden'), h('p', {}, 'Lege mit ＋ eine eigene Übung an.'))));
    }

    function templatesPane() {
      const items = [...S.templates].sort((a, b) => a.name.localeCompare(b.name, 'de'));
      if (!items.length) return h('div', { class: 'card' }, h('div', { class: 'empty' }, h('h3', {}, 'Noch keine Vorlagen'), h('p', {}, 'Öffne ein Training, tippe oben links auf ⋯ und wähle „Als Vorlage speichern“.')));
      return h('div', {}, items.map(t => h('button', { class: 'entry', style: { '--c': 'var(--accent)' }, onclick: () => actionSheet(t.name, [
        { label: 'Training starten (heute)', icon: 'plus', onClick: () => startFromTemplate(t) },
        { label: 'Umbenennen', icon: 'template', onClick: () => promptName({ title: 'Vorlage umbenennen', value: t.name, onSave: async name => { t.name = name; await saveItem('templates', t); } }) },
        { label: 'Vorlage löschen', icon: 'trash', danger: true, onClick: async () => { if (await confirmDialog({ title: 'Vorlage löschen?', message: `„${t.name}“ wird entfernt. Bereits eingetragene Trainings bleiben erhalten.`, confirmText: 'Löschen', danger: true })) { await removeItem('templates', t.id); toast('Vorlage gelöscht'); } } },
      ]) },
        h('div', { class: 'main' }, h('div', { class: 't' }, t.name), h('div', { class: 'meta' }, t.exercises.map(e => e.name).join(', ') || 'Keine Übungen')))));
    }

    el.replaceChildren(
      h('div', { class: 'page-head' }, h('h1', {}, mode === 'exercises' ? 'Übungen' : 'Vorlagen'),
        mode === 'exercises' ? h('button', { class: 'icon-btn', 'aria-label': 'Neue Übung', onclick: () => openExerciseForm(null) }, icon('plus', 26)) : null),
      segmented([{ value: 'exercises', label: 'Bibliothek' }, { value: 'templates', label: 'Vorlagen' }], mode, v => { mode = v; rerender(); }),
      h('div', { style: { height: '12px' } }),
      ...(mode === 'exercises' ? [search, h('div', { style: { height: '8px' } }), chips, list] : [templatesPane()]));
    if (mode === 'exercises') drawList();
  },
};
