// Erzeugt die App-Icons (SVG + PNG in allen Größen) ohne externe Bibliotheken.
// Aufruf:  node tools/make-icons.mjs
import { deflateSync } from 'node:zlib';
import { writeFileSync, mkdirSync } from 'node:fs';

mkdirSync('icons', { recursive: true });

/* ---------- SVG ---------- */
const svg = (pad = 0) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7b79f2"/><stop offset="1" stop-color="#3f3db8"/></linearGradient>
    <radialGradient id="ball" cx=".35" cy=".3" r=".85"><stop offset="0" stop-color="#ffffff"/><stop offset=".35" stop-color="#d9d9e6"/><stop offset="1" stop-color="#6c6c86"/></radialGradient>
  </defs>
  <rect width="512" height="512" fill="url(#bg)"/>
  <ellipse cx="256" cy="${392 - pad}" rx="${120 - pad / 2}" ry="${20 - pad / 6}" fill="#000" opacity=".22"/>
  <circle cx="256" cy="${245 - pad / 4}" r="${135 - pad}" fill="url(#ball)"/>
</svg>
`;
writeFileSync('icons/icon.svg', svg(0));

/* ---------- PNG (Pixel für Pixel gerendert, 3x3-Supersampling) ---------- */
const crcTable = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc32 = buf => { let c = 0xffffffff; for (const b of buf) c = crcTable[(c ^ b) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
function png(size, rgba) {
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4); ihdr[8] = 8; ihdr[9] = 6;
  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y++) { raw[y * (size * 4 + 1)] = 0; rgba.copy(raw, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4); }
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

/** Farbe an Position (u,v) in 0..1; ballScale verkleinert die Kugel (für maskable Icons) */
function shade(u, v, ballScale) {
  const bg = mix([123, 121, 242], [63, 61, 184], clamp((u + v) / 2));
  let col = bg;
  // Schatten
  const sx = (u - 0.5) / (0.234 * ballScale), sy = (v - (0.766 - (1 - ballScale) * 0.12)) / (0.039 * ballScale);
  if (sx * sx + sy * sy < 1) col = mix(col, [0, 0, 0], 0.22);
  // Kugel
  const cx = 0.5, cy = 0.48 - (1 - ballScale) * 0.02, r = 0.264 * ballScale;
  const dx = u - cx, dy = v - cy, d = Math.hypot(dx, dy);
  if (d < r) {
    const lx = (dx / r + 0.3), ly = (dy / r + 0.4);          // Lichtquelle oben links
    const t = clamp(Math.hypot(lx, ly) / 1.45);
    col = t < 0.35 ? mix([255, 255, 255], [217, 217, 230], t / 0.35) : mix([217, 217, 230], [108, 108, 134], (t - 0.35) / 0.65);
  }
  return col;
}
function render(size, { rounded = false, ballScale = 1 } = {}) {
  const buf = Buffer.alloc(size * size * 4), N = 3;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    let r = 0, g = 0, b = 0, a = 0;
    for (let sy = 0; sy < N; sy++) for (let sx = 0; sx < N; sx++) {
      const u = (x + (sx + 0.5) / N) / size, v = (y + (sy + 0.5) / N) / size;
      let cov = 1;
      if (rounded) { const rr = 0.2237; const qx = Math.abs(u - 0.5) - (0.5 - rr), qy = Math.abs(v - 0.5) - (0.5 - rr); cov = Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) <= rr ? 1 : 0; }
      const c = shade(u, v, ballScale);
      r += c[0] * cov; g += c[1] * cov; b += c[2] * cov; a += cov;
    }
    const o = (y * size + x) * 4;
    buf[o] = a ? r / a : 0; buf[o + 1] = a ? g / a : 0; buf[o + 2] = a ? b / a : 0; buf[o + 3] = Math.round((a / (N * N)) * 255);
  }
  return png(size, buf);
}
// iOS rundet selbst ab -> volle Fläche; Android/Manifest-Icons ebenfalls vollflächig
for (const s of [120, 152, 167, 180]) writeFileSync(`icons/icon-${s}.png`, render(s));
for (const s of [32, 192, 512]) writeFileSync(`icons/icon-${s}.png`, render(s));
// Maskable: Kugel im Sicherheitsbereich (innere 80 %)
writeFileSync('icons/icon-maskable-512.png', render(512, { ballScale: 0.78 }));
console.log('Icons erzeugt.');
