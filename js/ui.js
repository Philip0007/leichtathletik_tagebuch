// ui.js – kleine DOM-Helfer: h(), Icons, Bottom Sheets, Dialoge, Toasts, Eingabefelder

import { fmtNum, parseNum } from './format.js';

/** Element-Builder: h('div', {class:'x', onclick: fn}, 'Text', childEl) */
export function h(tag, props, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'style' && typeof v === 'object') {
      for (const [p, val] of Object.entries(v)) { if (p.startsWith('--')) el.style.setProperty(p, val); else el.style[p] = val; }
    }
    else if (k === 'html') el.innerHTML = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k in el && k !== 'list') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  const add = k => {
    if (k == null || k === false) return;
    if (Array.isArray(k)) k.forEach(add);
    else el.append(k.nodeType ? k : document.createTextNode(String(k)));
  };
  kids.forEach(add);
  return el;
}

/* ---------- Icons (Linien-Stil, 24er Raster) ---------- */
const P = {
  calendar: '<rect x="3.5" y="5" width="17" height="15.5" rx="3.5"/><path d="M3.5 10h17M8 3v3.5M16 3v3.5"/>',
  today: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  chart: '<path d="M4 20V11M10 20V4M16 20v-6M3 20h18"/>',
  dumbbell: '<path d="M6.5 6.5v11M17.5 6.5v11M3.5 9.5v5M20.5 9.5v5M6.5 12h11"/>',
  gear: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2.2"/><circle cx="9" cy="17" r="2.2"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  chevL: '<path d="M15 5l-7 7 7 7"/>',
  chevR: '<path d="M9 5l7 7-7 7"/>',
  up: '<path d="M6 14l6-6 6 6"/>',
  down: '<path d="M6 10l6 6 6-6"/>',
  trash: '<path d="M4 7h16M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13M10 11v6M14 11v6"/>',
  copy: '<rect x="8.5" y="8.5" width="11" height="11" rx="2.5"/><path d="M15.5 8.5V6A2.5 2.5 0 0 0 13 3.5H6A2.5 2.5 0 0 0 3.5 6v7A2.5 2.5 0 0 0 6 15.5h2.5"/>',
  close: '<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>',
  star: '<path d="M12 3.8l2.6 5.3 5.8.8-4.2 4.1 1 5.8L12 17l-5.2 2.8 1-5.8L3.6 9.9l5.8-.8z"/>',
  trophy: '<path d="M8 4h8v5a4 4 0 0 1-8 0zM8 6H4.5c0 3 1.5 4.5 3.5 4.8M16 6h3.5c0 3-1.5 4.5-3.5 4.8M12 13v4M8.5 20h7M10 17h4"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  more: '<circle cx="5.5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="18.5" cy="12" r="1.3"/>',
  timer: '<circle cx="12" cy="13.5" r="7.5"/><path d="M12 9.5v4.2l2.6 1.6M9.5 3h5"/>',
  download: '<path d="M12 4v11M7.5 10.5L12 15l4.5-4.5M5 19.5h14"/>',
  upload: '<path d="M12 15V4M7.5 8.5L12 4l4.5 4.5M5 19.5h14"/>',
  table: '<rect x="3.5" y="4.5" width="17" height="15" rx="3"/><path d="M3.5 10h17M3.5 15h17M9.5 4.5v15"/>',
  refresh: '<path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3M19.5 4.5v4h-4"/>',
  template: '<rect x="4" y="4" width="16" height="16" rx="3.5"/><path d="M4 9.5h16M9.5 9.5V20"/>',
};
export function icon(name, size = 22, fill = false) {
  const s = h('span', { class: 'ico' });
  s.innerHTML = `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="${fill ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[name] || ''}</svg>`;
  return s;
}

/* ---------- Bottom Sheet ---------- */
const sheetStack = [];
/**
 * openSheet({ title, full, build(api), beforeClose() -> bool|Promise<bool>, onClose })
 * api: { body, foot(el), left(el), setTitle(t), close(force) }
 */
export function openSheet({ title = '', full = false, build, beforeClose, onClose }) {
  const root = document.getElementById('sheets');
  const z = 100 + sheetStack.length * 4;
  const backdrop = h('div', { class: 'backdrop', style: { zIndex: z } });
  const body = h('div', { class: 'sheet-body' });
  const left = h('div', { class: 'sheet-left' });
  const titleEl = h('div', { class: 'sheet-title' }, title);
  const closeBtn = h('button', { class: 'sheet-x', 'aria-label': 'Schließen', onclick: () => api.close() }, icon('close', 16));
  const head = h('div', { class: 'sheet-head' }, h('div', { class: 'grabber' }), h('div', { class: 'sheet-bar' }, left, titleEl, closeBtn));
  const sheet = h('div', { class: 'sheet' + (full ? ' full' : ''), role: 'dialog', 'aria-label': title, style: { zIndex: z + 1 } }, head, body);
  let closed = false, footEl = null;

  const api = {
    el: sheet, body,
    setTitle: t => { titleEl.textContent = t; },
    left: el => { left.replaceChildren(el); },
    foot: el => { footEl?.remove(); footEl = h('div', { class: 'sheet-foot' }, el); sheet.append(footEl); },
    async close(force = false) {
      if (closed) return;
      if (!force && beforeClose && !(await beforeClose())) return;
      closed = true;
      sheet.classList.remove('open'); backdrop.classList.remove('open');
      sheetStack.splice(sheetStack.indexOf(api), 1);
      setTimeout(() => { sheet.remove(); backdrop.remove(); }, 380);
      onClose?.();
    },
  };
  backdrop.addEventListener('click', () => api.close());
  root.append(backdrop, sheet);
  sheetStack.push(api);
  build(api);
  requestAnimationFrame(() => requestAnimationFrame(() => { sheet.classList.add('open'); backdrop.classList.add('open'); }));

  // Nach unten wischen zum Schließen (am Kopfbereich)
  let y0 = null, dy = 0;
  head.addEventListener('touchstart', e => { y0 = e.touches[0].clientY; dy = 0; sheet.classList.add('dragging'); }, { passive: true });
  head.addEventListener('touchmove', e => { if (y0 == null) return; dy = Math.max(0, e.touches[0].clientY - y0); sheet.style.transform = `translateY(${dy}px)`; }, { passive: true });
  head.addEventListener('touchend', () => {
    if (y0 == null) return; y0 = null; sheet.classList.remove('dragging'); sheet.style.transform = '';
    if (dy > 100) api.close();
  });
  return api;
}

/** Kleine Aktionsliste im Sheet: items = [{label, icon, danger, onClick}] */
export function actionSheet(title, items) {
  return openSheet({
    title,
    build(api) {
      api.body.append(h('div', { class: 'actions' }, items.map(it =>
        h('button', { class: 'btn' + (it.danger ? ' danger' : ''), onclick: async () => { await api.close(true); it.onClick(); } },
          it.icon ? icon(it.icon, 20) : null, it.label))));
    },
  });
}

/* ---------- Bestätigungsdialog ---------- */
export function confirmDialog({ title, message = '', confirmText = 'OK', cancelText = 'Abbrechen', danger = false, single = false }) {
  return new Promise(resolve => {
    const done = v => { back.classList.remove('open'); setTimeout(() => back.remove(), 220); resolve(v); };
    const back = h('div', { class: 'alert-back' },
      h('div', { class: 'alert', role: 'alertdialog' },
        h('div', { class: 'a-text' }, h('h3', {}, title), message ? h('p', {}, message) : null),
        h('div', { class: 'alert-btns' },
          single ? null : h('button', { onclick: () => done(false) }, cancelText),
          h('button', { class: danger ? 'danger' : '', onclick: () => done(true) }, confirmText))));
    document.getElementById('app').append(back);
    requestAnimationFrame(() => back.classList.add('open'));
  });
}

/* ---------- Toast ---------- */
export function toast(msg) {
  const t = h('div', { class: 'toast' }, msg);
  document.getElementById('toasts').append(t);
  setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 260); }, 2000);
}

/* ---------- Eingabefelder ---------- */
/**
 * Zahlenfeld mit Dezimalkomma. decimals = Nachkommastellen (0 = ganze Zahl).
 * onChange(wert|null) wird bei jeder Eingabe aufgerufen.
 */
export function numInput({ value, decimals = 0, onChange, placeholder = '', cls = 'num', label, trim = false }) {
  // trim: keine überflüssigen Nullen (4 statt 4,00) – für Gewichte; Weiten behalten immer 2 Nachkommastellen
  const fmt = v => (v == null ? '' : trim ? fmtNum(v) : fmtNum(v, decimals > 0 ? decimals : 0));
  const inp = h('input', {
    type: 'text', class: cls, inputmode: decimals > 0 ? 'decimal' : 'numeric', autocomplete: 'off',
    placeholder, value: fmt(value), 'aria-label': label || placeholder || 'Zahl', enterkeyhint: 'done',
  });
  const read = () => {
    const v = parseNum(inp.value);
    return v == null ? null : (decimals > 0 ? Math.round(v * 10 ** decimals) / 10 ** decimals : Math.round(v));
  };
  inp.addEventListener('input', () => onChange?.(read()));
  inp.addEventListener('change', () => { const v = read(); inp.value = fmt(v); onChange?.(v); });
  inp.addEventListener('focus', () => setTimeout(() => inp.select?.(), 0));
  return inp;
}

/**
 * Plus/Minus-Feld. step darf eine Funktion sein (z. B. umschaltbar 1,25 / 2,5 kg).
 * Das Eingabefeld bleibt direkt tippbar (Dezimalkomma).
 */
export function stepper({ value, step = 1, min = 0, max = 9999, decimals = 0, onChange, placeholder = '–', label = '' }) {
  let v = value;
  const inp = numInput({ value: v, decimals, trim: decimals > 0, placeholder, label, onChange: x => { v = x; onChange(x); } });
  const set = n => {
    v = Math.min(max, Math.max(min, Math.round(n * 100) / 100));
    inp.value = fmtNum(v);
    onChange(v);
  };
  const stepNow = () => (typeof step === 'function' ? step() : step);
  return h('div', { class: 'stepper' },
    h('button', { type: 'button', 'aria-label': `${label} weniger`, onclick: () => set((v ?? 0) - stepNow()) }, '−'),
    inp,
    h('button', { type: 'button', 'aria-label': `${label} mehr`, onclick: () => set((v ?? 0) + stepNow()) }, '+'));
}

/** Segmented Control: options = [{value,label}], liefert Element */
export function segmented(options, value, onChange) {
  const wrap = h('div', { class: 'seg', role: 'tablist' });
  const draw = () => wrap.replaceChildren(...options.map(o =>
    h('button', { class: o.value === value ? 'on' : '', type: 'button', onclick: () => { value = o.value; draw(); onChange(o.value); } }, o.label)));
  draw();
  return wrap;
}

/** Zeile im iOS-Listenstil */
export const row = (label, control, sub) => h('div', { class: 'row' }, h('div', { class: 'lbl' }, label, sub ? h('div', { class: 'sub' }, sub) : null), control);

/** Leerer Zustand mit stilisierter Kugel */
export function emptyState(title, text, btnLabel, onBtn) {
  const art = h('span', { html: `<svg class="art" viewBox="0 0 96 96"><defs><radialGradient id="eg" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#9c9af8"/><stop offset="1" stop-color="#4b49c9"/></radialGradient></defs><ellipse cx="48" cy="82" rx="26" ry="5" fill="currentColor" opacity=".12"/><circle cx="48" cy="46" r="30" fill="url(#eg)"/><ellipse cx="38" cy="34" rx="9" ry="6" fill="#fff" opacity=".35" transform="rotate(-30 38 34)"/></svg>` });
  return h('div', { class: 'empty' }, art, h('h3', {}, title), h('p', {}, text),
    btnLabel ? h('button', { class: 'btn primary', onclick: onBtn }, btnLabel) : null);
}
