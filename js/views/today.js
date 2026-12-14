// today.js – „Heute“: Begrüßung, Wochenleiste, Einträge von heute

import { h, icon } from '../ui.js';
import { openRestTimer } from '../timer.js';
import { backupBanner } from './settings.js';
import { S } from '../state.js';
import { WEEKDAYS_SHORT, addDays, fromISO, todayISO, weekStart } from '../format.js';
import { CATS, sessionCats } from '../meta.js';
import { dayPanel } from './day.js';

function greeting() {
  const hr = new Date().getHours();
  const g = hr < 11 ? 'Guten Morgen' : hr < 18 ? 'Hallo' : 'Guten Abend';
  const name = (S.settings.name || '').trim();
  return name ? `${g}, ${name}!` : `${g}!`;
}

export const todayView = {
  render(el) {
    const today = todayISO(), mon = weekStart(today);
    let count = 0;
    const days = Array.from({ length: 7 }, (_, i) => addDays(mon, i));
    const strip = days.map((iso, i) => {
      const ss = S.sessions.filter(s => s.date === iso), cs = S.competitions.filter(c => c.date === iso);
      count += ss.length + cs.length;
      const cats = new Set([...ss.flatMap(s => sessionCats(s)), ...(cs.length ? ['wettkampf'] : [])]);
      return h('button', { class: iso === today ? 'today' : '', 'aria-label': iso },
        WEEKDAYS_SHORT[i], h('b', {}, String(fromISO(iso).getDate())),
        h('span', { class: 'dots' }, [...cats].slice(0, 3).map(k => h('i', { style: { '--c': CATS[k].color } }))));
    });
    el.replaceChildren(...[
      h('div', { class: 'page-head' },
        h('div', { class: 'hello' }, h('h1', {}, greeting()),
          h('p', {}, count ? `${count} ${count === 1 ? 'Eintrag' : 'Einträge'} diese Woche – weiter so!` : 'Diese Woche ist noch frei. Zeit für ein Training?')),
        h('button', { class: 'icon-btn', 'aria-label': 'Pausentimer', onclick: openRestTimer }, icon('timer', 26))),
      backupBanner(),
      h('div', { class: 'weekstrip' }, strip),
      dayPanel(today)].filter(Boolean));
  },
};
