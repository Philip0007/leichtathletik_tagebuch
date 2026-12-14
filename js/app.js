// app.js – Start der App: Datenbank laden, Tabs verdrahten, Views rendern, Service Worker registrieren

import { loadAll, onDataChange } from './state.js';
import { requestPersistence } from './db.js';
import { h, icon } from './ui.js';
import { todayISO } from './format.js';
import { calendarView } from './views/calendar.js';
import { todayView } from './views/today.js';
import { statsView } from './views/stats.js';
import { libraryView } from './views/library.js';
import { settingsView } from './views/settings.js';
import { openSessionEditor } from './views/session.js';

const views = { calendar: calendarView, today: todayView, stats: statsView, library: libraryView, settings: settingsView };
const tabIcons = { calendar: 'calendar', today: 'today', stats: 'chart', library: 'dumbbell', settings: 'gear' };
const viewEl = document.getElementById('view');
let current = 'calendar';

function render() {
  const scroll = viewEl.scrollTop;
  views[current].render(viewEl, render);
  viewEl.scrollTop = scroll;
}
function show(tab) {
  views[current].leave?.();       // z. B. Diagramme der Statistik freigeben
  const changed = tab !== current;
  current = tab;
  document.querySelectorAll('.tab').forEach(t => t.classList.toggle('active', t.dataset.tab === tab));
  viewEl.scrollTop = 0;
  render();
  if (changed) { viewEl.classList.remove('enter'); void viewEl.offsetWidth; viewEl.classList.add('enter'); }
}

/* ---------- Service Worker + „Neue Version verfügbar“ ---------- */
function showUpdateBanner(worker) {
  if (document.querySelector('.update-banner')) return;
  const bar = h('div', { class: 'update-banner', role: 'status' },
    h('span', {}, 'Neue Version verfügbar'),
    h('button', { class: 'btn small primary', onclick: () => { window.__updating = true; worker.postMessage('SKIP_WAITING'); bar.querySelector('button').textContent = 'Lädt …'; } }, 'Neu laden'));
  document.getElementById('app').append(bar);
}
function setupServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  // Beim Entwickeln auf dem PC (localhost) keinen Service Worker verwenden, sonst sieht man Änderungen nicht sofort.
  // Zum Testen des Offline-Betriebs: http://localhost:8080/?sw
  const dev = ['localhost', '127.0.0.1'].includes(location.hostname) && !location.search.includes('sw');
  if (dev) { navigator.serviceWorker.getRegistrations().then(rs => rs.forEach(r => r.unregister())); return; }

  navigator.serviceWorker.register('sw.js').then(reg => {
    const check = () => { if (reg.waiting && navigator.serviceWorker.controller) showUpdateBanner(reg.waiting); };
    check();
    reg.addEventListener('updatefound', () => {
      const w = reg.installing;
      w?.addEventListener('statechange', () => { if (w.state === 'installed') check(); });
    });
    // iOS lädt installierte Web-Apps selten neu: beim Zurückkehren in die App und stündlich nach Updates sehen
    document.addEventListener('visibilitychange', () => { if (!document.hidden) reg.update().catch(() => {}); });
    setInterval(() => reg.update().catch(() => {}), 60 * 60 * 1000);
  }).catch(err => console.warn('Service Worker:', err));

  navigator.serviceWorker.addEventListener('controllerchange', () => { if (window.__updating) location.reload(); });
}

async function start() {
  document.querySelectorAll('.tab').forEach(t => {
    t.querySelector('.ti').append(icon(tabIcons[t.dataset.tab], 25));
    t.addEventListener('click', () => show(t.dataset.tab));
  });
  const fab = document.getElementById('fab');
  fab.append(icon('plus', 30));
  fab.addEventListener('click', () => openSessionEditor({ date: todayISO() }));

  await loadAll();
  requestPersistence();          // iOS bitten, die Daten nicht automatisch zu löschen
  onDataChange(render);          // jede Datenänderung zeichnet die aktuelle Ansicht neu
  show('calendar');
  setupServiceWorker();
}

start().catch(err => {
  console.error(err);
  viewEl.replaceChildren(h('div', { class: 'card' }, h('h3', {}, 'Fehler beim Start'), h('p', {}, String(err.message || err))));
});
