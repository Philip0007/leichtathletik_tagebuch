// export.js – CSV-Export (Excel), JSON-Backup, Import, Alles löschen

import * as db from './db.js';
import { S, setSetting, reloadAll } from './state.js';
import { fmtDate, fmtNum, todayISO } from './format.js';
import { CATS, disciplineLabel } from './meta.js';

/* ---------- Datei ausliefern: iOS-Teilen-Menü, sonst Download ---------- */
async function deliver(filename, mime, text, bom = false) {
  const blob = new Blob([bom ? '﻿' + text : text], { type: mime + ';charset=utf-8' });
  try {
    const file = new File([blob], filename, { type: mime });
    if (navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file], title: filename });
      return 'shared';
    }
  } catch (e) {
    if (e.name === 'AbortError') return 'cancelled';       // Teilen-Menü abgebrochen
    // sonst: auf Download zurückfallen
  }
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement('a'), { href: url, download: filename });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
  return 'downloaded';
}

/* ---------- CSV ---------- */
const COLUMNS = ['Datum', 'Uhrzeit', 'Art', 'Titel', 'Ort', 'Dauer (Min)', 'Gefühl (1-5)', 'Kategorie', 'Übung', 'Nr', 'Gewicht (kg)', 'Wiederholungen', 'RPE', 'Aufwärmsatz',
  'Weite (m)', 'Gültig', 'Gerät (kg)', 'Technik/Art', 'Distanz', 'Einheit', 'Dauer (s)', 'Runden', 'Seite', 'Platzierung', 'Notiz'];
const cell = v => {
  if (v == null || v === '') return '';
  const s = typeof v === 'number' ? fmtNum(v) : String(v);
  return /[;"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export function buildCSV() {
  const rows = [];
  const add = obj => rows.push(COLUMNS.map(c => cell(obj[c])).join(';'));
  const sorted = [...S.sessions].sort((a, b) => (a.date + (a.time || '')).localeCompare(b.date + (b.time || '')));
  for (const s of sorted) {
    const base = { Datum: fmtDate(s.date), Uhrzeit: s.time, Art: 'Training', Titel: s.title, Ort: s.location, 'Dauer (Min)': s.durationMin, 'Gefühl (1-5)': s.feeling };
    for (const ex of s.exercises) {
      const b = { ...base, Kategorie: CATS[ex.category]?.label, Übung: ex.name }, d = ex.data || {};
      if (ex.type === 'strength') (d.sets || []).forEach((st, i) => add({ ...b, Nr: i + 1, 'Gewicht (kg)': st.kg, Wiederholungen: st.reps, RPE: st.rpe, Aufwärmsatz: st.warmup ? 'ja' : '', Notiz: i === 0 ? ex.note : '' }));
      else if (ex.type === 'throw') {
        const ts = d.throws || [];
        const t = { ...b, 'Gerät (kg)': d.implementKg, 'Technik/Art': [d.variant, d.turns != null ? `${d.turns} Drehungen` : '', d.swings != null ? `${d.swings} Vorschwünge` : ''].filter(Boolean).join(', ') };
        if (!ts.length) add({ ...t, Notiz: ex.note });
        ts.forEach((th, i) => add({ ...t, Nr: i + 1, 'Weite (m)': th.distance != null ? fmtNum(th.distance, 2) : '', Gültig: th.foul ? 'nein' : 'ja', Notiz: [th.note, i === 0 ? ex.note : ''].filter(Boolean).join(' | ') }));
      } else if (ex.type === 'circuit') {
        const stations = d.stations || [];
        if (!stations.length) add({ ...b, Runden: d.rounds, Notiz: ex.note });
        stations.forEach((st, i) => add({ ...b, Übung: `${ex.name}: ${st.name}`, Nr: i + 1, Wiederholungen: st.mode === 'reps' ? st.value : '', 'Dauer (s)': st.mode === 'time' ? st.value : d.workSec, Runden: d.rounds, Notiz: `Belastung ${d.workSec ?? ''} s / Pause ${d.restSec ?? ''} s` }));
      } else if (ex.type === 'run') add({ ...b, 'Technik/Art': d.kind, Wiederholungen: d.reps, Distanz: d.distance, Einheit: d.unit, 'Dauer (s)': d.durationSec, Notiz: ex.note });
      else if (ex.type === 'stretch') add({ ...b, 'Dauer (s)': d.durationSec, Seite: d.side, Notiz: ex.note });
    }
    if (!s.exercises.length) add({ ...base, Notiz: s.notes });
  }
  for (const c of [...S.competitions].sort((a, b) => a.date.localeCompare(b.date))) {
    const b = { Datum: fmtDate(c.date), Art: 'Wettkampf', Titel: c.name, Ort: c.location, Kategorie: 'Wettkampf', Übung: disciplineLabel(c), 'Gerät (kg)': c.implementKg, Platzierung: c.place };
    if (!c.attempts.length) add({ ...b, Notiz: c.notes });
    c.attempts.forEach((a, i) => add({ ...b, Nr: i + 1, 'Weite (m)': a.distance != null ? fmtNum(a.distance, 2) : '', Gültig: a.foul ? 'nein' : 'ja', Notiz: i === 0 ? c.notes : '' }));
  }
  return [COLUMNS.join(';'), ...rows].join('\r\n');
}
export async function exportCSV() {
  return deliver(`wurftagebuch-${todayISO()}.csv`, 'text/csv', buildCSV(), true);   // BOM + Semikolon: Excel (DE) öffnet es direkt richtig
}

/* ---------- JSON-Backup ---------- */
export async function buildBackup() {
  const data = {};
  for (const store of db.STORES) data[store] = await db.getAll(store);
  return { app: 'wurftagebuch', format: 1, exportedAt: new Date().toISOString(), data };
}
export async function exportBackup() {
  const json = JSON.stringify(await buildBackup());
  const res = await deliver(`wurftagebuch-backup-${todayISO()}.json`, 'application/json', json);
  if (res !== 'cancelled') await setSetting('lastBackupAt', Date.now());
  return res;
}

/** Liest und prüft eine Backup-Datei. Wirft Error mit deutscher Meldung bei Problemen. */
export async function readBackupFile(file) {
  let obj;
  try { obj = JSON.parse(await file.text()); } catch { throw new Error('Die Datei ist kein gültiges Backup (JSON nicht lesbar).'); }
  if (obj?.app !== 'wurftagebuch' || !obj.data) throw new Error('Das ist keine Backup-Datei dieser App.');
  for (const k of ['sessions', 'competitions', 'exercises', 'templates', 'settings']) if (!Array.isArray(obj.data[k])) throw new Error(`Backup unvollständig (${k} fehlt).`);
  return obj;
}
/** Ersetzt ALLE aktuellen Daten durch den Inhalt des Backups */
export async function restoreBackup(obj) {
  for (const store of db.STORES) { await db.clear(store); await db.putMany(store, obj.data[store]); }
  await reloadAll();
}

/* ---------- Alles löschen ---------- */
export async function wipeAll() {
  for (const store of db.STORES) await db.clear(store);
  await reloadAll();      // lädt neu und füllt die Standard-Übungsbibliothek wieder auf
}
