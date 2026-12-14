// stats.js – reine Berechnungen (kein DOM): Bestleistungen, 1RM, Zeitreihen, Übersicht, Verlauf.

import { S } from './state.js';
import { addDays, fmtKg, fmtMeters, fmtNum, fromISO, toISO, todayISO, weekStart } from './format.js';
import { bestOf, disciplineLabel, disciplineOf, hasData } from './meta.js';

/** Geschätztes 1RM nach Epley: kg × (1 + Wdh/30); bei 1 Wiederholung = Gewicht */
export const epley = (kg, reps) => (reps <= 1 ? kg : kg * (1 + reps / 30));

/* ---------- Zeiträume ---------- */
export function rangeStart(range, today = todayISO()) {
  if (range === '4w') return addDays(today, -27);
  if (range === '3m') { const d = fromISO(today); d.setMonth(d.getMonth() - 3); return toISO(d); }
  if (range === 'season') {                       // Saison beginnt am 1. des eingestellten Monats (Standard: Oktober)
    const m = (S.settings.seasonStartMonth ?? 10) - 1, d = fromISO(today);
    return toISO(new Date(d.getFullYear() - (d.getMonth() < m ? 1 : 0), m, 1));
  }
  return null;                                    // alles
}
const inRange = (date, from) => !from || date >= from;

/* ---------- Bestleistungen ---------- */
/**
 * Liefert Map schlüssel → Rekord. Schlüssel:
 *  throw:<Disziplin|ÜbungsId>:<kg>   beste Trainingsweite
 *  comp:<Disziplin>:<kg>             beste Wettkampfweite
 *  kg:<ÜbungsId>                     höchstes Gewicht (ohne Aufwärmsätze)
 *  1rm:<ÜbungsId>                    bestes geschätztes 1RM (nur Sätze bis 12 Wdh.)
 */
export function buildRecords(sessions = S.sessions, comps = S.competitions) {
  const m = new Map();
  const upd = (key, rec) => { const c = m.get(key); if (!c || rec.value > c.value) m.set(key, rec); };
  for (const s of sessions) for (const ex of s.exercises) {
    const d = ex.data || {};
    if (ex.type === 'throw') {
      const best = bestOf(d.throws), disc = disciplineOf(ex);
      if (best != null) upd(`throw:${disc || ex.exerciseId}:${d.implementKg}`, { kind: 'throw', label: ex.name, disc, kg: d.implementKg, value: best, date: s.date, exerciseId: ex.exerciseId });
    } else if (ex.type === 'strength') {
      for (const set of d.sets || []) {
        if (set.warmup || !set.kg) continue;
        upd(`kg:${ex.exerciseId}`, { kind: 'kg', label: ex.name, value: set.kg, reps: set.reps, date: s.date, exerciseId: ex.exerciseId });
        if (set.reps && set.reps <= 12) upd(`1rm:${ex.exerciseId}`, { kind: '1rm', label: ex.name, value: epley(set.kg, set.reps), from: `${fmtNum(set.kg)} kg × ${set.reps}`, date: s.date, exerciseId: ex.exerciseId });
      }
    }
  }
  for (const c of comps) {
    const best = bestOf(c.attempts);
    if (best != null) upd(`comp:${c.discipline}:${c.implementKg}`, { kind: 'comp', label: disciplineLabel(c), disc: c.discipline, kg: c.implementKg, value: best, date: c.date, name: c.name });
  }
  return m;
}

export function recordText(r) {
  switch (r.kind) {
    case 'throw': return `${r.label} (${fmtNum(r.kg)} kg): ${fmtMeters(r.value)}`;
    case 'comp': return `${r.label} im Wettkampf (${fmtNum(r.kg)} kg): ${fmtMeters(r.value)}`;
    case 'kg': return `${r.label}: ${fmtKg(r.value)}`;
    case '1rm': return `${r.label} – geschätztes 1RM: ${fmtNum(r.value, 1)} kg`;
    default: return r.label;
  }
}

/**
 * Welche Bestleistungen entstehen, wenn session/competition gespeichert wird?
 * Verglichen wird mit dem gespeicherten Stand (inkl. alter Version desselben Eintrags),
 * so feiert erneutes Speichern ohne Verbesserung nicht noch einmal.
 * Der allererste Eintrag einer Übung zählt nicht als Rekord.
 */
export function detectNewRecords({ session, competition } = {}) {
  const base = buildRecords(S.sessions, S.competitions);
  const sessions = session ? [...S.sessions.filter(s => s.id !== session.id), session] : S.sessions;
  const comps = competition ? [...S.competitions.filter(c => c.id !== competition.id), competition] : S.competitions;
  const next = buildRecords(sessions, comps), out = [];
  for (const [k, r] of next) { const b = base.get(k); if (b && r.value > b.value + 1e-9) out.push({ ...r, prev: b.value }); }
  return out;
}

/* ---------- Zeitreihen für Diagramme ---------- */
/** Beste Weite pro Trainingstag und Gerätegewicht + Wettkampfweiten einer Disziplin */
export function throwSeries(disc, from) {
  const byKg = new Map(), comp = new Map();
  for (const s of S.sessions) {
    if (!inRange(s.date, from)) continue;
    for (const ex of s.exercises) {
      if (ex.type !== 'throw' || disciplineOf(ex) !== disc) continue;
      const best = bestOf(ex.data.throws);
      if (best == null) continue;
      const m = byKg.get(ex.data.implementKg) || new Map();
      m.set(s.date, Math.max(m.get(s.date) ?? 0, best)); byKg.set(ex.data.implementKg, m);
    }
  }
  for (const c of S.competitions) {
    if (c.discipline !== disc || !inRange(c.date, from)) continue;
    const best = bestOf(c.attempts);
    if (best != null) comp.set(c.date, Math.max(comp.get(c.date) ?? 0, best));
  }
  return { byKg, comp };
}

/** Kraftübungen, bei denen es Daten gibt: [{id,name}] */
export function strengthExercises() {
  const m = new Map();
  for (const s of S.sessions) for (const ex of s.exercises) if (ex.type === 'strength' && hasData(ex)) m.set(ex.exerciseId, ex.name);
  return [...m].map(([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name, 'de'));
}
/** Pro Trainingstag: höchstes Gewicht und bestes geschätztes 1RM einer Kraftübung */
export function strengthSeries(exerciseId, from) {
  const days = new Map();
  for (const s of S.sessions) {
    if (!inRange(s.date, from)) continue;
    for (const ex of s.exercises) {
      if (ex.exerciseId !== exerciseId) continue;
      for (const set of ex.data.sets || []) {
        if (set.warmup || !set.kg) continue;
        const d = days.get(s.date) || { kg: 0, rm: 0 };
        d.kg = Math.max(d.kg, set.kg);
        if (set.reps && set.reps <= 12) d.rm = Math.max(d.rm, epley(set.kg, set.reps));
        days.set(s.date, d);
      }
    }
  }
  return [...days].sort((a, b) => a[0].localeCompare(b[0])).map(([date, v]) => ({ date, kg: v.kg, rm: v.rm || null }));
}

export const sessionVolume = s => s.exercises.reduce((sum, ex) => sum + (ex.type === 'strength' ? (ex.data.sets || []).reduce((a, st) => a + (st.warmup ? 0 : (st.kg || 0) * (st.reps || 0)), 0) : 0), 0);
export const sessionThrows = s => s.exercises.reduce((sum, ex) => sum + (ex.type === 'throw' ? (ex.data.throws || []).length : 0), 0);

/** Summen pro Kalenderwoche (Mo–So) von „von“ bis zur aktuellen Woche; fehlende Wochen = 0 */
export function weeklyTotals(from, pick) {
  const sessions = S.sessions.filter(s => inRange(s.date, from));
  if (!sessions.length) return null;
  const first = weekStart(from || sessions.reduce((m, s) => (s.date < m ? s.date : m), sessions[0].date));
  const sums = new Map();
  sessions.forEach(s => sums.set(weekStart(s.date), (sums.get(weekStart(s.date)) || 0) + pick(s)));
  const labels = [], values = [];
  for (let w = first; w <= weekStart(todayISO()); w = addDays(w, 7)) { labels.push(w); values.push(Math.round((sums.get(w) || 0) * 10) / 10); }
  return { labels, values };
}

/** Anzahl Übungen je Kategorie (Wettkämpfe als eigene Kategorie) */
export function categoryCounts(from) {
  const n = {};
  S.sessions.filter(s => inRange(s.date, from)).forEach(s => s.exercises.forEach(e => { n[e.category] = (n[e.category] || 0) + 1; }));
  const comps = S.competitions.filter(c => inRange(c.date, from)).length;
  if (comps) n.wettkampf = comps;
  return n;
}

/* ---------- Kennzahlen oben ---------- */
export function overview() {
  const today = todayISO(), ws = weekStart(today), month = today.slice(0, 7);
  const weeks = new Set([...S.sessions.map(s => weekStart(s.date)), ...S.competitions.map(c => weekStart(c.date))]);
  let w = ws, streak = 0;
  if (!weeks.has(w)) w = addDays(w, -7);          // laufende Woche ohne Training bricht die Serie noch nicht ab
  while (weeks.has(w)) { streak++; w = addDays(w, -7); }
  return {
    week: S.sessions.filter(s => weekStart(s.date) === ws).length,
    month: S.sessions.filter(s => s.date.startsWith(month)).length,
    total: S.sessions.length, streak,
  };
}

/* ---------- Verlauf pro Übung ---------- */
export function historyFor(exerciseId) {
  return S.sessions
    .flatMap(s => s.exercises.filter(e => e.exerciseId === exerciseId && hasData(e)).map(ex => ({ date: s.date, session: s, ex })))
    .sort((a, b) => (b.date + (b.session.time || '')).localeCompare(a.date + (a.session.time || '')));
}
/** Übungen mit mindestens einem Eintrag + Anzahl */
export function exercisesWithHistory() {
  const m = new Map();
  for (const s of S.sessions) for (const ex of s.exercises) if (hasData(ex)) {
    const c = m.get(ex.exerciseId) || { id: ex.exerciseId, name: ex.name, type: ex.type, category: ex.category, n: 0 };
    c.n++; c.name = ex.name; m.set(ex.exerciseId, c);
  }
  return [...m.values()].sort((a, b) => a.name.localeCompare(b.name, 'de'));
}
