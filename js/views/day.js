// day.js – Einträge eines Tages (Trainings + Wettkämpfe) als Panel; genutzt in Kalender und „Heute“

import { h, icon, emptyState } from '../ui.js';
import { sessionsOn, competitionsOn } from '../state.js';
import { fmtDateLong, fmtDuration, fmtMeters, todayISO } from '../format.js';
import { CATS, FEELINGS, avgOf, bestOf, disciplineLabel, sessionCats, validThrows } from '../meta.js';
import { openSessionEditor, openCopyPicker, cloneSessionForDate } from './session.js';
import { openCompetitionEditor } from './competition.js';
import { openTemplatePicker } from './templates.js';
import { startFromTemplate } from './library.js';

/** Zeilen "Kugelstoßen: beste 12,34 m · Ø 11,80 m" für Wurfübungen mit gültigen Weiten */
function throwLines(s) {
  return s.exercises.filter(e => e.type === 'throw').map(e => {
    const v = validThrows(e.data);
    return v.length ? h('div', { class: 'meta', style: { color: 'var(--c-wurf)', fontWeight: 600 } }, `${e.name}: beste ${fmtMeters(Math.max(...v))} · Ø ${fmtMeters(avgOf(v))}`) : null;
  });
}
function sessionCard(s) {
  const cats = sessionCats(s);
  const meta = [s.time, fmtDuration(s.durationMin), s.location].filter(Boolean).join(' · ');
  return h('button', { class: 'entry', style: { '--c': CATS[cats[0] || 'kraft'].color }, onclick: () => openSessionEditor({ id: s.id }) },
    h('div', { class: 'main' },
      h('div', { class: 't' }, s.title || 'Training'),
      meta ? h('div', { class: 'meta' }, meta) : null,
      s.exercises.length ? h('div', { class: 'meta' }, s.exercises.map(e => e.name).slice(0, 4).join(', ') + (s.exercises.length > 4 ? ` +${s.exercises.length - 4}` : '')) : null,
      throwLines(s),
      cats.length ? h('div', { class: 'tags' }, cats.map(c => h('span', { class: 'tag', style: { '--c': CATS[c].color } }, CATS[c].label))) : null),
    s.feeling ? h('div', { class: 'emo' }, FEELINGS[s.feeling - 1]) : null);
}
function competitionCard(c) {
  const best = bestOf(c.attempts);
  return h('button', { class: 'entry', style: { '--c': CATS.wettkampf.color }, onclick: () => openCompetitionEditor({ id: c.id }) },
    h('div', { class: 'main' },
      h('div', { class: 't' }, '🏆 ', c.name || 'Wettkampf'),
      h('div', { class: 'meta' }, [disciplineLabel(c), c.implementKg ? `${String(c.implementKg).replace('.', ',')} kg` : '', c.location, c.place ? `Platz ${c.place}` : ''].filter(Boolean).join(' · ')),
      h('div', { class: 'tags' }, h('span', { class: 'tag', style: { '--c': CATS.wettkampf.color } }, 'Wettkampf'))),
    best != null ? h('div', { class: 'big' }, fmtMeters(best)) : null);
}

export function dayPanel(iso) {
  const sessions = sessionsOn(iso), comps = competitionsOn(iso);
  const copy = () => openCopyPicker(src => openSessionEditor({ draft: cloneSessionForDate(src, iso) }));
  return h('section', { class: 'day-panel' },
    h('div', { class: 'day-head' }, h('h2', {}, fmtDateLong(iso)), iso === todayISO() ? h('span', { class: 'pill' }, 'Heute') : null),
    sessions.map(sessionCard), comps.map(competitionCard),
    !sessions.length && !comps.length
      ? h('div', { class: 'card', style: { marginBottom: '10px' } }, emptyState('Noch kein Training an diesem Tag', 'Jetzt eintragen – dein zukünftiges Ich sagt Danke.', 'Training eintragen', () => openSessionEditor({ date: iso })))
      : null,
    h('div', { class: 'day-actions' },
      sessions.length || comps.length ? h('button', { class: 'btn small', onclick: () => openSessionEditor({ date: iso }) }, icon('plus', 18), 'Training') : null,
      h('button', { class: 'btn small', onclick: () => openCompetitionEditor({ date: iso }) }, icon('trophy', 18), 'Wettkampf'),
      h('button', { class: 'btn small', onclick: copy }, icon('copy', 18), 'Kopieren'),
      h('button', { class: 'btn small', onclick: () => openTemplatePicker(t => startFromTemplate(t, iso)) }, icon('template', 18), 'Vorlage')));
}
