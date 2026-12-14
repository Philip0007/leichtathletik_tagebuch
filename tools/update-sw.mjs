// Aktualisiert die Datei-Liste im Service Worker und (optional) die Versionsnummer.
//   node tools/update-sw.mjs            -> nur Dateiliste aktualisieren
//   node tools/update-sw.mjs 1.0.1      -> zusätzlich Version auf 1.0.1 setzen
// Danach alles auf GitHub hochladen.
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, posix } from 'node:path';

const SKIP = new Set(['tools', 'node_modules', '.git', '.claude', 'sw.js', 'README.md', '.gitignore']);
const files = [];
(function walk(dir, prefix) {
  for (const name of readdirSync(dir).sort()) {
    if (SKIP.has(name) && prefix === '') continue;
    const full = join(dir, name), rel = posix.join(prefix, name);
    if (statSync(full).isDirectory()) walk(full, rel);
    else if (!/\.(md|txt)$/i.test(name)) files.push(rel);
  }
})('.', '');

const list = ['./', ...files.filter(f => f !== 'index.html'), ].sort();
list.splice(1, 0, 'index.html');
const block = `// <ASSETS>\nconst ASSETS = [\n${list.map(f => `  '${f}',`).join('\n')}\n];\n// </ASSETS>`;
let sw = readFileSync('sw.js', 'utf8');
sw = sw.replace(/\/\/ <ASSETS>[\s\S]*?\/\/ <\/ASSETS>/, block);
writeFileSync('sw.js', sw);
console.log(`Service Worker: ${list.length} Dateien eingetragen.`);

const v = process.argv[2];
if (v) {
  if (!/^\d+\.\d+\.\d+$/.test(v)) { console.error('Version bitte als 1.2.3 angeben'); process.exit(1); }
  const p = 'js/version.js';
  writeFileSync(p, readFileSync(p, 'utf8').replace(/APP_VERSION = '[^']*'/, `APP_VERSION = '${v}'`));
  console.log(`Version auf ${v} gesetzt.`);
}
