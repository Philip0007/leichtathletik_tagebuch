// meta.js – Kategorien, Übungstypen, Standardwerte, Zusammenfassungen, Startbibliothek

import { fmtNum, fmtMeters, fmtSeconds } from './format.js';

/** Kategorien mit Farben (CSS-Variablen aus base.css) */
export const CATS = {
  wurf:       { label: 'Wurf',       color: 'var(--c-wurf)' },
  kraft:      { label: 'Kraft',      color: 'var(--c-kraft)' },
  zirkel:     { label: 'Zirkel',     color: 'var(--c-zirkel)' },
  laufen:     { label: 'Laufen',     color: 'var(--c-laufen)' },
  dehnen:     { label: 'Dehnen',     color: 'var(--c-dehnen)' },
  wettkampf:  { label: 'Wettkampf',  color: 'var(--c-wettkampf)' },
};
/** Übungstypen: bestimmen, welche Eingabefelder erscheinen */
export const TYPES = {
  throw:    { label: 'Würfe',            cat: 'wurf' },
  strength: { label: 'Kraft',            cat: 'kraft' },
  circuit:  { label: 'Zirkel',           cat: 'zirkel' },
  run:      { label: 'Laufen/Aufwärmen', cat: 'laufen' },
  stretch:  { label: 'Dehnen/Mobility',  cat: 'dehnen' },
};
export const FEELINGS = ['😫', '😕', '😐', '🙂', '🤩'];
export const FEELING_LABELS = ['Sehr schlecht', 'Schlecht', 'Okay', 'Gut', 'Super'];

/** Wettkampf-Disziplinen */
export const DISCIPLINES = { kugel: 'Kugelstoßen', hammer: 'Hammerwurf', other: 'Andere' };
export const disciplineLabel = c => (c.discipline === 'other' ? (c.otherName || 'Wurf') : DISCIPLINES[c.discipline] || 'Wurf');

export const catColor = key => (CATS[key] || CATS.kraft).color;

/** Leere Daten je Übungstyp (settings wird für das Standard-Gerätegewicht gebraucht) */
export function defaultData(type, settings = {}) {
  switch (type) {
    case 'strength': return { sets: [{ kg: null, reps: null, warmup: false, rpe: null }] };
    case 'throw':    return { implementKg: settings.implementKg ?? 4, variant: '', turns: null, swings: null, throws: [] };
    case 'circuit':  return { rounds: 3, workSec: 40, restSec: 20, stations: [] };
    case 'run':      return { kind: 'Einlaufen', distance: null, unit: 'm', durationSec: null, reps: null };
    case 'stretch':  return { durationSec: null, side: 'beide' };
    default:         return {};
  }
}

/** Kategorien-Schlüssel eines Trainings (aus seinen Übungen) */
export function sessionCats(s) {
  const set = new Set((s.exercises || []).map(e => e.category || TYPES[e.type]?.cat).filter(Boolean));
  return [...set];
}
/** Beste gültige Weite eines Wurf-Eintrags / Wettkampfs */
export function bestOf(attempts) {
  const v = (attempts || []).filter(a => !a.foul && a.distance != null).map(a => a.distance);
  return v.length ? Math.max(...v) : null;
}

/** Wurde bei dieser Übung etwas eingetragen? (leere Einträge zählen nicht als „letztes Mal“) */
export function hasData(e) {
  const d = e.data || {};
  switch (e.type) {
    case 'strength': return (d.sets || []).some(s => s.kg != null || s.reps != null);
    case 'throw': return (d.throws || []).some(t => t.distance != null);
    case 'circuit': return (d.stations || []).length > 0;
    case 'run': return d.distance != null || d.durationSec != null || d.reps != null;
    case 'stretch': return d.durationSec != null;
    default: return true;
  }
}
/** Disziplin einer Wurfübung (aus Bibliothek, sonst am Namen erkannt) */
export function disciplineOf(ex) {
  if (ex.discipline) return ex.discipline;
  if (/kugel/i.test(ex.name)) return 'kugel';
  if (/hammer/i.test(ex.name)) return 'hammer';
  return null;
}
/** Gültige Weiten eines Wurf-Eintrags */
export const validThrows = d => (d.throws || []).filter(t => !t.foul && t.distance != null).map(t => t.distance);
export const avgOf = arr => (arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : null);

/** Sätze als Text: gleiche aufeinanderfolgende Sätze werden zusammengefasst ("2× 60 kg × 8") */
export function setsText(sets) {
  const out = [];
  for (const s of sets || []) {
    if (s.kg == null && s.reps == null) continue;
    const txt = `${s.kg != null ? fmtNum(s.kg) + ' kg' : ''}${s.kg != null && s.reps != null ? ' × ' : ''}${s.reps != null ? s.reps : ''}${s.warmup ? ' (W)' : ''}`;
    const prev = out[out.length - 1];
    if (prev && prev.txt === txt) prev.n++; else out.push({ txt, n: 1 });
  }
  return out.map(o => (o.n > 1 ? `${o.n}× ${o.txt}` : o.txt)).join(' · ');
}

/** Kurzbeschreibung einer Übung für die Listenansicht */
export function summarize(ex) {
  const d = ex.data || {};
  switch (ex.type) {
    case 'strength': {
      const sets = (d.sets || []).filter(s => !s.warmup && (s.kg != null || s.reps != null));
      if (!sets.length) return 'Noch keine Sätze';
      const top = Math.max(...sets.map(s => s.kg || 0));
      return `${sets.length} ${sets.length === 1 ? 'Satz' : 'Sätze'}${top ? ` · max. ${fmtNum(top)} kg` : ''}`;
    }
    case 'throw': {
      const n = (d.throws || []).length, best = bestOf(d.throws);
      if (!n) return `${fmtNum(d.implementKg)} kg · noch keine Würfe`;
      return `${fmtNum(d.implementKg)} kg · ${n} Würfe${best != null ? ` · beste ${fmtMeters(best)}` : ''}`;
    }
    case 'circuit': return `${d.rounds || 0} Runden · ${(d.stations || []).length} Stationen`;
    case 'run': {
      const parts = [d.kind];
      if (d.reps) parts.push(`${d.reps} ×`);
      if (d.distance) parts.push(`${fmtNum(d.distance)} ${d.unit}`);
      if (d.durationSec) parts.push(fmtSeconds(d.durationSec));
      return parts.join(' ');
    }
    case 'stretch': return [d.durationSec ? fmtSeconds(d.durationSec) : '', d.side || ''].filter(Boolean).join(' · ') || 'Dehnen';
    default: return '';
  }
}

/** Vorgefüllte Übungsbibliothek (feste IDs, damit sie nie doppelt angelegt wird) */
const mk = (key, name, type, category, extra = {}) => ({ id: 'seed-' + key, name, type, category, description: '', favorite: false, builtin: true, ...extra });
export const SEED_EXERCISES = [
  mk('kugel', 'Kugelstoßen', 'throw', 'wurf', { discipline: 'kugel', favorite: true }),
  mk('hammer', 'Hammerwerfen', 'throw', 'wurf', { discipline: 'hammer', favorite: true }),
  mk('mb-stoss', 'Medizinball-Stoß', 'throw', 'wurf'),
  mk('mb-rueck', 'Medizinball-Rückwurf über Kopf', 'throw', 'wurf'),
  mk('mb-rot', 'Medizinball-Rotationswurf', 'throw', 'wurf'),
  mk('kniebeuge', 'Kniebeuge', 'strength', 'kraft'),
  mk('frontkniebeuge', 'Frontkniebeuge', 'strength', 'kraft'),
  mk('kreuzheben', 'Kreuzheben', 'strength', 'kraft'),
  mk('bankdruecken', 'Bankdrücken', 'strength', 'kraft'),
  mk('schraegbank', 'Schrägbankdrücken', 'strength', 'kraft'),
  mk('umsetzen', 'Umsetzen', 'strength', 'kraft'),
  mk('reissen', 'Reißen', 'strength', 'kraft'),
  mk('sprungkniebeuge', 'Sprungkniebeugen', 'strength', 'kraft'),
  mk('boxjumps', 'Box Jumps', 'strength', 'kraft'),
  mk('ausfall', 'Ausfallschritte', 'strength', 'kraft'),
  mk('klimmzuege', 'Klimmzüge', 'strength', 'kraft'),
  mk('rudern', 'Rudern', 'strength', 'kraft'),
  mk('twists', 'Russian Twists', 'strength', 'kraft'),
  mk('landmine', 'Landmine Rotation', 'strength', 'kraft'),
  mk('holzhacker', 'Holzhacker', 'strength', 'kraft'),
  mk('plank', 'Plank', 'strength', 'kraft'),
  mk('zirkel', 'Zirkeltraining', 'circuit', 'zirkel'),
  mk('einlaufen', 'Einlaufen', 'run', 'laufen'),
  mk('sprints', 'Sprints', 'run', 'laufen'),
  mk('steigerungen', 'Steigerungen', 'run', 'laufen'),
  mk('laufabc', 'Lauf-ABC', 'run', 'laufen'),
  mk('huefte', 'Hüftdehnung', 'stretch', 'dehnen'),
  mk('bws', 'Brustwirbelsäulen-Mobility', 'stretch', 'dehnen'),
];
