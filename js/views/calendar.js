// calendar.js – Startscreen: Monatsansicht (Woche ab Montag), Punkte je Kategorie, Wischen, „Heute“

import { h, icon } from '../ui.js';
import { S } from '../state.js';
import { MONTHS, WEEKDAYS_SHORT, toISO, todayISO, addDays, weekStart, fmtDateLong } from '../format.js';
import { CATS, sessionCats } from '../meta.js';
import { dayPanel } from './day.js';
import { backupBanner } from './settings.js';

let cur = new Date(); cur.setDate(1);          // angezeigter Monat
let selected = todayISO();
let anim = '';

/** Datum -> Set der Kategorie-Schlüssel (für die Punkte) */
function categoryMap() {
  const map = new Map();
  const add = (date, cat) => { if (!map.has(date)) map.set(date, new Set()); map.get(date).add(cat); };
  S.sessions.forEach(s => { const c = sessionCats(s); (c.length ? c : ['kraft']).forEach(k => add(s.date, k)); });
  S.competitions.forEach(c => add(c.date, 'wettkampf'));
  return map;
}

export const calendarView = {
  render(el, rerender) {
    const y = cur.getFullYear(), m = cur.getMonth();
    const go = d => { cur = new Date(y, m + d, 1); anim = d > 0 ? 'from-right' : 'from-left'; rerender(); };
    const goToday = () => { const t = new Date(); cur = new Date(t.getFullYear(), t.getMonth(), 1); selected = todayISO(); anim = ''; rerender(); };

    const first = toISO(new Date(y, m, 1));
    const start = weekStart(first);
    const daysInMonth = new Date(y, m + 1, 0).getDate();
    const offset = (new Date(y, m, 1).getDay() + 6) % 7;
    const weeks = Math.ceil((offset + daysInMonth) / 7);
    const cats = categoryMap(), today = todayISO();

    const cells = [];
    for (let i = 0; i < weeks * 7; i++) {
      const iso = addDays(start, i);
      const inMonth = Number(iso.slice(5, 7)) === m + 1;
      const set = cats.get(iso);
      cells.push(h('button', {
        class: 'cal-day' + (inMonth ? '' : ' other') + (iso === today ? ' today' : '') + (iso === selected ? ' sel' : ''),
        'aria-label': fmtDateLong(iso), onclick: () => { selected = iso; if (!inMonth) { cur = new Date(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, 1); } anim = ''; rerender(); },
      }, h('span', { class: 'n' }, String(Number(iso.slice(8)))),
        h('span', { class: 'dots' }, set ? [...set].slice(0, 4).map(k => h('i', { style: { '--c': CATS[k].color } })) : null)));
    }

    const grid = h('div', { class: 'cal-grid ' + anim }, cells);
    // Wischen zwischen Monaten
    let x0 = 0, y0 = 0;
    grid.addEventListener('touchstart', e => { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
    grid.addEventListener('touchend', e => {
      const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0;
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) go(dx < 0 ? 1 : -1);
    });
    anim = '';

    el.replaceChildren(...[
      backupBanner(),
      h('div', { class: 'page-head' },
        h('div', {}, h('div', { class: 'eyebrow' }, String(y)), h('h1', {}, MONTHS[m])),
        h('div', { class: 'head-actions' },
          h('button', { class: 'btn small', onclick: goToday }, 'Heute'),
          h('button', { class: 'icon-btn', 'aria-label': 'Vorheriger Monat', onclick: () => go(-1) }, icon('chevL')),
          h('button', { class: 'icon-btn', 'aria-label': 'Nächster Monat', onclick: () => go(1) }, icon('chevR')))),
      h('div', { class: 'cal' }, h('div', { class: 'cal-week' }, WEEKDAYS_SHORT.map(d => h('span', {}, d))), grid),
      dayPanel(selected)].filter(Boolean));
  },
};
