// format.js – Datum und Zahlen (deutsch: TT.MM.JJJJ, Dezimalkomma, Woche beginnt Montag)

export const MONTHS = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
export const WEEKDAYS_SHORT = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
export const WEEKDAYS_LONG = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'];

const pad = n => String(n).padStart(2, '0');

/** Date -> "JJJJ-MM-TT" (lokale Zeit, so wird in der DB gespeichert) */
export const toISO = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
/** "JJJJ-MM-TT" -> Date (lokale Mitternacht) */
export const fromISO = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
export const todayISO = () => toISO(new Date());

/** "2026-12-14" -> "14.12.2026" */
export const fmtDate = iso => { const [y, m, d] = iso.split('-'); return `${d}.${m}.${y}`; };
/** "Montag, 14.12.2026" */
export function fmtDateLong(iso) {
  const d = fromISO(iso);
  return `${WEEKDAYS_LONG[(d.getDay() + 6) % 7]}, ${fmtDate(iso)}`;
}

export const addDays = (iso, n) => { const d = fromISO(iso); d.setDate(d.getDate() + n); return toISO(d); };
/** Montag der Woche, in der iso liegt */
export const weekStart = iso => { const d = fromISO(iso); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return toISO(d); };

/** Zahl -> Text mit Komma. dec = feste Nachkommastellen, sonst bis zu 2 (ohne unnötige Nullen) */
export function fmtNum(n, dec) {
  if (n == null || n === '' || Number.isNaN(n)) return '';
  const s = dec != null ? Number(n).toFixed(dec) : String(Math.round(Number(n) * 100) / 100);
  return s.replace('.', ',');
}
/** Text -> Zahl. Akzeptiert Komma und Punkt. Leer/ungültig -> null */
export function parseNum(str) {
  if (typeof str === 'number') return str;
  const v = parseFloat(String(str ?? '').trim().replace(',', '.'));
  return Number.isFinite(v) ? v : null;
}
export const fmtMeters = m => (m == null ? '–' : `${fmtNum(m, 2)} m`);
export const fmtKg = k => (k == null ? '–' : `${fmtNum(k)} kg`);

export function fmtDuration(min) {
  if (!min) return '';
  const h = Math.floor(min / 60), m = Math.round(min % 60);
  return h ? (m ? `${h} Std ${m} Min` : `${h} Std`) : `${m} Min`;
}
export function fmtSeconds(s) {
  if (s == null) return '';
  if (s < 60) return `${s} s`;
  const m = Math.floor(s / 60), r = s % 60;
  return r ? `${m}:${pad(r)} min` : `${m} min`;
}
