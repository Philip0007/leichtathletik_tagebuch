// settings.js – Tab „Einstellungen“ + Backup-Erinnerung (backupBanner)

import { h, icon, confirmDialog, toast, numInput, row, segmented } from '../ui.js';
import { S, setSetting } from '../state.js';
import { MONTHS } from '../format.js';
import { exportBackup, exportCSV, readBackupFile, restoreBackup, wipeAll } from '../export.js';

const DAY = 86400000;
const fmtStamp = ms => new Date(ms).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' });

/* ---------- Erinnerung: Backup älter als 2 Wochen ---------- */
export function backupBanner() {
  const hasData = S.sessions.length + S.competitions.length > 0;
  const ref = S.settings.lastBackupAt ?? S.settings.firstUseAt;
  if (!hasData || !ref || Date.now() - ref < 14 * DAY) return null;
  if ((S.settings.backupSnoozeUntil || 0) > Date.now()) return null;
  const days = Math.floor((Date.now() - ref) / DAY);
  return h('div', { class: 'banner' },
    h('div', { class: 'bn-text' }, h('b', {}, 'Zeit für ein Backup'),
      h('div', {}, S.settings.lastBackupAt ? `Dein letztes Backup ist ${days} Tage alt.` : 'Du hast noch kein Backup erstellt.')),
    h('div', { class: 'bn-btns' },
      h('button', { class: 'btn small primary', onclick: () => runBackup() }, 'Jetzt sichern'),
      h('button', { class: 'btn small', onclick: () => setSetting('backupSnoozeUntil', Date.now() + 3 * DAY) }, 'Später')));
}

async function runBackup() {
  try {
    const res = await exportBackup();
    if (res !== 'cancelled') toast(res === 'shared' ? 'Backup gesichert ✓' : 'Backup heruntergeladen ✓');
  } catch (e) { console.error(e); toast('Backup fehlgeschlagen'); }
}

/* ---------- Zahlenfeld, das beim Verlassen speichert ---------- */
function saveNum(key, decimals = 0) {
  let val = S.settings[key];
  const inp = numInput({ value: val, decimals, trim: true, onChange: v => { val = v; } });
  inp.addEventListener('change', () => { if (val) setSetting(key, val); });
  return inp;
}

async function importFlow(file) {
  try {
    const obj = await readBackupFile(file);
    const d = obj.data;
    const ok = await confirmDialog({
      title: 'Backup einspielen?',
      message: `Backup vom ${fmtStamp(Date.parse(obj.exportedAt) || Date.now())}: ${d.sessions.length} Trainings, ${d.competitions.length} Wettkämpfe, ${d.exercises.length} Übungen, ${d.templates.length} Vorlagen.\n\nAlle aktuellen Daten auf diesem Gerät werden dadurch ERSETZT.`,
      confirmText: 'Ersetzen', danger: true,
    });
    if (!ok) return;
    await restoreBackup(obj);
    toast('Backup eingespielt ✓');
  } catch (e) {
    await confirmDialog({ title: 'Import nicht möglich', message: e.message || String(e), confirmText: 'OK', single: true });
  }
}

async function wipeFlow() {
  if (!await confirmDialog({ title: 'Alle Daten löschen?', message: 'Alle Trainings, Wettkämpfe, eigenen Übungen und Vorlagen werden von diesem Gerät entfernt.', confirmText: 'Weiter', danger: true })) return;
  if (!await confirmDialog({ title: 'Wirklich endgültig?', message: 'Das kann nicht rückgängig gemacht werden. Tipp: Erstelle vorher ein Backup.', confirmText: 'Endgültig löschen', danger: true })) return;
  await wipeAll();
  toast('Alle Daten gelöscht');
}

let persisted = false;
navigator.storage?.persisted?.().then(v => { persisted = v; }).catch(() => {});

export const settingsView = {
  render(el) {
    const lastBackup = S.settings.lastBackupAt;
    const fileIn = h('input', { type: 'file', accept: '.json,application/json', style: { display: 'none' }, onchange: e => { const f = e.target.files[0]; e.target.value = ''; if (f) importFlow(f); } });
    const gear = h('div', { class: 'seg' });
    const drawGear = () => gear.replaceChildren(...[3, 4].map(kg => h('button', { type: 'button', class: S.settings.implementKg === kg ? 'on' : '', onclick: async () => { await setSetting('implementKg', kg); } }, `${kg} kg`)));
    drawGear();
    const season = h('select', { 'aria-label': 'Saisonstart', onchange: e => setSetting('seasonStartMonth', Number(e.target.value)) }, MONTHS.map((m, i) => h('option', { value: i + 1 }, m)));
    season.value = S.settings.seasonStartMonth ?? 10;

    const link = (label, sub, ico, onclick, danger) => h('button', { class: 'row', style: { width: '100%', textAlign: 'left' }, onclick },
      h('span', { style: { color: danger ? 'var(--danger)' : 'var(--accent)' } }, icon(ico, 22)),
      h('div', { class: 'lbl', style: danger ? { color: 'var(--danger)' } : {} }, h('div', { style: { fontWeight: 600 } }, label), sub ? h('div', { class: 'sub' }, sub) : null));

    el.replaceChildren(
      h('div', { class: 'page-head' }, h('h1', {}, 'Einstellungen')),
      h('div', { class: 'section-title' }, 'Profil'),
      h('div', { class: 'group' }, row('Name', h('input', { type: 'text', value: S.settings.name, placeholder: 'für die Begrüßung', autocomplete: 'off', onchange: e => setSetting('name', e.target.value.trim()) }))),
      h('div', { class: 'section-title' }, 'Training'),
      h('div', { class: 'group' },
        row('Standard-Pause (Sek.)', saveNum('restSeconds')),
        h('div', { class: 'row stack' }, h('div', { class: 'sub' }, 'Standard-Gerätegewicht'),
          h('div', { class: 'gear' }, gear, h('div', { style: { width: '96px' } }, saveNum('implementKg', 2)))),
        row('Saison beginnt im', season)),
      h('div', { class: 'section-title' }, 'Daten & Backup'),
      h('div', { class: 'group' },
        link('Backup erstellen (JSON)', lastBackup ? `Letztes Backup: ${fmtStamp(lastBackup)}` : 'Noch kein Backup – empfohlen!', 'download', runBackup),
        link('Backup einspielen', 'Ersetzt alle aktuellen Daten', 'upload', () => fileIn.click()),
        link('Export für Excel (CSV)', 'Alle Trainings und Wettkämpfe als Tabelle', 'table', async () => { try { const r = await exportCSV(); if (r !== 'cancelled') toast('CSV exportiert ✓'); } catch (e) { console.error(e); toast('Export fehlgeschlagen'); } }),
        fileIn),
      h('p', { class: 'foot-note' }, persisted ? '🔒 Der Speicher ist vor automatischem Löschen geschützt.' : 'Hinweis: iOS kann Daten von Web-Apps nach längerer Nichtnutzung löschen. Erstelle deshalb regelmäßig ein Backup.'),
      h('div', { class: 'section-title' }, 'Gefahrenzone'),
      h('div', { class: 'group' }, link('Alle Daten löschen', 'Entfernt alles von diesem Gerät', 'trash', wipeFlow, true)),
      h('div', { class: 'section-title' }, 'Über'),
      h('div', { class: 'group' },
        row('Version', h('span', { class: 'sub', style: { fontSize: '16px' } }, self.APP_VERSION || '–')),
        link('Nach Update suchen', 'Lädt neue Versionen, wenn online', 'refresh', async () => {
          const reg = await navigator.serviceWorker?.getRegistration();
          if (!reg) { toast('Updates gibt es nur in der installierten App'); return; }
          try { await reg.update(); toast(reg.waiting || reg.installing ? 'Neue Version gefunden …' : 'Du hast die neueste Version ✓'); } catch { toast('Keine Verbindung'); }
        })));
  },
};
