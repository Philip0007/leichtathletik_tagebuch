// timer.js – Pausentimer: großer Countdown im Sheet, kleine Anzeige oben rechts wenn das Sheet zu ist.
// Ton (Web Audio) + Vibration, soweit iOS das erlaubt: iOS-Safari unterstützt navigator.vibrate NICHT,
// und Audio startet nur nach einer Berührung – deshalb wird der AudioContext beim Start-Tippen „entsperrt“.
// Die Zeit wird über einen Endzeitpunkt berechnet und läuft daher auch korrekt weiter, wenn der Bildschirm kurz aus war.

import { h, icon, openSheet, toast } from './ui.js';
import { S } from './state.js';

export const fmtClock = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

const T = { state: 'idle', endAt: 0, total: 0, remainMs: 0, tick: null, audio: null, lock: null, ui: null, sheetOpen: false, chip: null };
const remaining = () => (T.state === 'running' ? Math.max(0, Math.ceil((T.endAt - Date.now()) / 1000)) : Math.ceil(T.remainMs / 1000));
const defaultSec = () => S.settings.restSeconds || 120;

/* ---------- Ton ---------- */
function unlockAudio() {
  try {
    if (!T.audio) T.audio = new (window.AudioContext || window.webkitAudioContext)();
    if (T.audio.state === 'suspended') T.audio.resume();
  } catch { /* kein Ton möglich */ }
}
function beep() {
  const ac = T.audio; if (!ac) return;
  const now = ac.currentTime;
  [0, 0.28, 0.56].forEach((t, i) => {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = 'sine'; o.frequency.value = i === 2 ? 1175 : 880;
    g.gain.setValueAtTime(0.0001, now + t);
    g.gain.exponentialRampToValueAtTime(0.45, now + t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, now + t + 0.24);
    o.connect(g).connect(ac.destination); o.start(now + t); o.stop(now + t + 0.26);
  });
}
async function keepAwake(on) {
  try {
    if (on && navigator.wakeLock && !T.lock) T.lock = await navigator.wakeLock.request('screen');
    else if (!on && T.lock) { await T.lock.release(); T.lock = null; }
  } catch { T.lock = null; }
}

/* ---------- Steuerung ---------- */
function ensureTick() {
  if (T.tick) return;
  T.tick = setInterval(() => { if (T.state === 'running' && remaining() <= 0) finish(); render(); }, 250);
}
export function startRest(sec = defaultSec()) {
  unlockAudio();
  T.total = sec; T.endAt = Date.now() + sec * 1000; T.state = 'running';
  ensureTick(); keepAwake(true); render();
}
function finish() {
  T.state = 'done'; T.remainMs = 0;
  beep();
  if (navigator.userActivation?.hasBeenActive !== false) navigator.vibrate?.([300, 150, 300, 150, 500]);   // iOS: nicht unterstützt, wird ignoriert
  keepAwake(false);
  if (!T.sheetOpen) toast('Pause vorbei – weiter geht’s! 💪');
  setTimeout(() => { if (T.state === 'done') { T.state = 'idle'; render(); } }, 12000);
}
const pause = () => { T.remainMs = Math.max(0, T.endAt - Date.now()); T.state = 'paused'; render(); };
const resume = () => { unlockAudio(); T.endAt = Date.now() + T.remainMs; T.state = 'running'; render(); };
const stop = () => { T.state = 'idle'; keepAwake(false); render(); };
function adjust(sec) {
  if (T.state === 'running') { T.endAt += sec * 1000; T.total = Math.max(T.total, remaining()); }
  else if (T.state === 'paused') T.remainMs = Math.max(1000, T.remainMs + sec * 1000);
  render();
}

/* ---------- Anzeige ---------- */
function render() { T.ui?.(); updateChip(); }
function updateChip() {
  const show = T.state !== 'idle' && !T.sheetOpen;
  if (!show) { T.chip?.remove(); T.chip = null; return; }
  if (!T.chip) {
    T.chip = h('button', { class: 'timer-chip', 'aria-label': 'Pausentimer öffnen', onclick: openRestTimer }, icon('timer', 18), h('b', {}));
    document.getElementById('app').append(T.chip);
  }
  T.chip.classList.toggle('done', T.state === 'done');
  T.chip.querySelector('b').textContent = T.state === 'done' ? 'Los!' : fmtClock(remaining());
}

export function openRestTimer() {
  if (T.sheetOpen) return;
  openSheet({
    title: 'Pausentimer',
    onClose: () => { T.sheetOpen = false; T.ui = null; updateChip(); },
    build(api) {
      T.sheetOpen = true;
      const R = 96, C = 2 * Math.PI * R;
      const time = h('div', { class: 'timer-time' });
      const ringWrap = h('div', { class: 'ring' });
      ringWrap.innerHTML = `<svg viewBox="0 0 220 220"><circle cx="110" cy="110" r="${R}" class="ring-bg"/><circle id="ring-fg" cx="110" cy="110" r="${R}" class="ring-fg" stroke-dasharray="${C}" stroke-dashoffset="0" transform="rotate(-90 110 110)"/></svg>`;
      ringWrap.append(time);
      const main = h('button', { class: 'btn primary timer-main', onclick: () => { if (T.state === 'running') pause(); else if (T.state === 'paused') resume(); else startRest(T.state === 'done' ? T.total || defaultSec() : defaultSec()); } });
      const minus = h('button', { class: 'btn timer-adj', 'aria-label': '15 Sekunden weniger', onclick: () => adjust(-15) }, '−15 s');
      const plus = h('button', { class: 'btn timer-adj', 'aria-label': '15 Sekunden mehr', onclick: () => adjust(15) }, '+15 s');
      const presets = h('div', { class: 'chips', style: { justifyContent: 'center', flexWrap: 'wrap' } },
        [60, 90, 120, 180, 240].map(s => h('button', { class: 'chip', onclick: () => startRest(s) }, fmtClock(s))));
      const reset = h('button', { class: 'btn small', style: { alignSelf: 'center' }, onclick: stop }, 'Zurücksetzen');
      api.body.append(h('div', { class: 'timer-box' }, ringWrap, h('div', { class: 'timer-ctrl' }, minus, main, plus), h('div', { class: 'section-title', style: { justifyContent: 'center' } }, 'Schnellstart'), presets, reset));

      T.ui = () => {
        const idle = T.state === 'idle', left = idle ? defaultSec() : remaining();
        time.textContent = T.state === 'done' ? 'Los!' : fmtClock(left);
        time.classList.toggle('done', T.state === 'done');
        const frac = idle ? 1 : T.state === 'done' ? 0 : Math.min(1, left / Math.max(1, T.total));
        const fg = ringWrap.querySelector('#ring-fg');
        fg.style.strokeDashoffset = String(C * (1 - frac));
        fg.classList.toggle('done', T.state === 'done');
        main.textContent = T.state === 'running' ? 'Pause' : T.state === 'paused' ? 'Weiter' : T.state === 'done' ? 'Nochmal' : 'Start';
        minus.disabled = plus.disabled = idle || T.state === 'done';
      };
      T.ui(); updateChip();
    },
  });
}
