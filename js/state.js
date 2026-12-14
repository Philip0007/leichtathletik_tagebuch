// state.js – In-Memory-Cache aller Daten + Speichern mit Benachrichtigung der Views.
// Die Views lesen synchron aus S; Schreiben geht über saveItem/removeItem/setSetting.

import * as db from './db.js';
import { SEED_EXERCISES, hasData } from './meta.js';

export const DEFAULTS = {
  name: '',
  restSeconds: 120,
  implementKg: 4,
  lastBackupAt: null,
  seeded: false,
};

export const S = { sessions: [], competitions: [], exercises: [], templates: [], settings: { ...DEFAULTS } };

const listeners = new Set();
export const onDataChange = fn => { listeners.add(fn); return () => listeners.delete(fn); };
const emit = () => listeners.forEach(fn => fn());

export async function loadAll() {
  const [sessions, competitions, exercises, templates, settingRows] = await Promise.all(
    ['sessions', 'competitions', 'exercises', 'templates', 'settings'].map(db.getAll));
  Object.assign(S, { sessions, competitions, exercises, templates });
  S.settings = { ...DEFAULTS };
  settingRows.forEach(r => { S.settings[r.key] = r.value; });
  if (!S.settings.seeded) {          // erster Start: Übungsbibliothek befüllen
    await db.putMany('exercises', SEED_EXERCISES);
    S.exercises = await db.getAll('exercises');
    await setSetting('seeded', true);
  }
  if (!S.settings.firstUseAt) await setSetting('firstUseAt', Date.now());   // Bezugspunkt für die Backup-Erinnerung
}

export async function saveItem(store, obj) {
  obj.updatedAt = Date.now();
  await db.put(store, obj);
  S[store] = await db.getAll(store);
  emit();
  return obj;
}
export async function removeItem(store, id) {
  await db.del(store, id);
  S[store] = await db.getAll(store);
  emit();
}
export async function setSetting(key, value) {
  S.settings[key] = value;
  await db.put('settings', { key, value });
  emit();
}

/** Nach Import/Löschen: alles neu laden */
export async function reloadAll() { await loadAll(); emit(); }

/* ---- Abfragen ---- */
export const sessionsOn = iso => S.sessions.filter(s => s.date === iso).sort((a, b) => (a.time || '').localeCompare(b.time || ''));
/**
 * „Letztes Mal“: jüngste frühere Ausführung derselben Bibliotheksübung
 * (anderes Training, nicht später als das angegebene Datum).
 */
export function lastEntryFor(exerciseId, date, excludeSessionId) {
  const cands = S.sessions
    .filter(s => s.id !== excludeSessionId && (!date || s.date <= date) && s.exercises.some(e => e.exerciseId === exerciseId && hasData(e)))
    .sort((a, b) => (b.date + (b.time || '')).localeCompare(a.date + (a.time || '')));
  if (!cands.length) return null;
  const s = cands[0];
  return { date: s.date, ex: s.exercises.filter(e => e.exerciseId === exerciseId && hasData(e)).pop() };
}
export const competitionsOn = iso => S.competitions.filter(c => c.date === iso);
