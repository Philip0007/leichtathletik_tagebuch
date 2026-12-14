# Wurftagebuch – Trainings-App (PWA)

Trainingstagebuch für Leichtathletik-Würfe (Kugel, Hammer), Kraft, Zirkel, Laufen und Dehnen.
Reines HTML/CSS/JavaScript, kein Build-Schritt, alle Daten nur auf dem Gerät (IndexedDB), komplett offline nutzbar.

## Ordnerstruktur

```
index.html            Einstieg
manifest.json         PWA-Beschreibung (Name, Icons, Farben)
sw.js                 Service Worker (Offline-Cache + Update-Logik)
css/                  base.css (Variablen, Tab-Bar), components.css (Buttons, Sheets), views.css (Ansichten)
js/app.js             Start, Tabs, Service-Worker-Registrierung
js/db.js              IndexedDB-Wrapper
js/state.js           Daten-Cache und Speichern
js/meta.js            Kategorien, Übungstypen, Startbibliothek
js/stats.js           Berechnungen (Bestleistungen, 1RM, Zeitreihen)
js/export.js          CSV, Backup, Import
js/timer.js           Pausentimer
js/confetti.js        Konfetti bei neuer Bestleistung
js/version.js         Versionsnummer (einzige Stelle)
js/views/             Kalender, Heute, Training, Übungs-Editoren, Wettkampf, Bibliothek, Vorlagen, Statistik, Einstellungen
js/vendor/            Chart.js (lokal)
icons/                App-Icons (SVG + PNG)
tools/                Hilfsskripte (nicht für die Nutzerin gedacht)
```

## 1. Lokal auf dem Windows-PC testen

Du brauchst Node.js (https://nodejs.org, „LTS“ installieren). Öffne ein Terminal im Projektordner und starte:

```powershell
node tools/serve.mjs
```

Dann im Chrome `http://localhost:8080` öffnen. (Wichtig: nicht einfach `index.html` doppelklicken – ES-Module und IndexedDB brauchen einen Server.)
Beenden mit `Strg + C`.

**iPhone-Ansicht in Chrome:** `F12` drücken → `Strg + Shift + M` (Geräte-Symbolleiste) → oben „iPhone 12 Pro“ (390 × 844) wählen.
Tipp: Im Reiter „Application“ → „Storage“ siehst du die Datenbank, mit „Clear site data“ setzt du sie zurück.

**Offline-Betrieb testen:** Der Service Worker ist auf `localhost` absichtlich aus, damit du Änderungen sofort siehst.
Zum Testen `http://localhost:8080/?sw` öffnen, einmal laden, dann in den DevTools unter „Network“ → „Offline“ anhaken und neu laden – die App muss weiter laufen.

## 2. Auf GitHub Pages veröffentlichen (Schritt für Schritt)

1. **Konto anlegen:** https://github.com → „Sign up“ → E-Mail, Passwort, Benutzername wählen (der Benutzername steckt später in der Adresse). E-Mail bestätigen.
2. **Repository erstellen:** Oben rechts `+` → „New repository“.
   - Name z. B. `wurftagebuch` (nur Kleinbuchstaben, keine Leerzeichen)
   - „Public“ wählen (GitHub Pages ist im kostenlosen Tarif für öffentliche Repositories gedacht; die App enthält keine privaten Daten, die liegen nur auf dem iPhone)
   - Haken bei „Add a README file“ **nicht** setzen → „Create repository“.
3. **Dateien hochladen:** Auf der leeren Repository-Seite „uploading an existing file“ anklicken.
   Dann im Windows-Explorer den **Inhalt** des Projektordners markieren (`index.html`, `manifest.json`, `sw.js` und die Ordner `css`, `js`, `icons`, optional `tools`) und ins Browserfenster ziehen – nicht den übergeordneten Ordner `app` selbst.
   Warten, bis alle Dateien aufgelistet sind → unten „Commit changes“.
   Kontrolle: Im Repository müssen `index.html` und `sw.js` direkt auf der obersten Ebene liegen.
4. **GitHub Pages aktivieren:** „Settings“ (Zahnrad-Reiter des Repositories) → links „Pages“ → bei „Source“ „Deploy from a branch“ → Branch `main`, Ordner `/ (root)` → „Save“.
5. Nach 1–2 Minuten erscheint oben auf der Pages-Seite die Adresse: `https://DEIN-NAME.github.io/wurftagebuch/`. Diese Adresse im Handy öffnen.

> **Wichtig:** Die Adresse (Benutzername und Repository-Name) nie mehr ändern. Die Daten der App sind an diese Adresse gebunden – bei einer neuen Adresse wäre die App „leer“.

## 3. App auf dem iPhone installieren

1. Die Adresse in **Safari** öffnen (nicht in Chrome oder einem anderen Browser).
2. Unten auf das **Teilen-Symbol** (Quadrat mit Pfeil nach oben) tippen.
3. Nach unten scrollen → **„Zum Home-Bildschirm“** → oben rechts „Hinzufügen“.
4. Ab jetzt über das neue Symbol auf dem Home-Bildschirm starten – dann läuft die App ohne Safari-Leisten.
5. Beim ersten Start ein-, zweimal mit Internet öffnen, damit alles für den Offline-Betrieb geladen wird.
6. In den Einstellungen den Namen eintragen und **regelmäßig ein Backup erstellen** (Teilen-Menü → „In Dateien sichern“ oder per AirDrop/Mail an sich selbst).

## 4. Updates hochladen, ohne dass Daten verloren gehen

Die Daten liegen auf dem iPhone in IndexedDB und werden von Updates **nicht** angefasst, solange die Adresse gleich bleibt.

1. Änderungen am Code machen und lokal testen.
2. Version erhöhen und die Dateiliste des Service Workers aktualisieren:
   ```powershell
   node tools/update-sw.mjs 1.0.1
   ```
   (Das ist wichtig! Ohne neue Version erkennt das iPhone das Update nicht.)
3. Auf GitHub im Repository: „Add file“ → „Upload files“ → geänderte Dateien (mindestens `sw.js`, `js/version.js` und alles, was du geändert hast) hochladen → „Commit changes“. Gleiche Dateinamen werden überschrieben.
4. Nach 1–2 Minuten ist die neue Version online. Beim nächsten Öffnen der App (mit Internet) erscheint oben **„Neue Version verfügbar“** → „Neu laden“ tippen.

## Hinweise zu iOS

- Der **Pausentimer** gibt einen Ton aus; Vibration unterstützt iOS-Safari nicht (wird dort ignoriert). Der Ton läuft nur bei eingeschaltetem Klingelton-Schalter nicht stumm, und die App muss geöffnet bleiben (der Bildschirm wird während des Timers wach gehalten, soweit iOS das erlaubt).
- iOS kann Daten von Webseiten nach langer Nichtnutzung löschen. Für installierte Home-Bildschirm-Apps ist das selten, aber nicht ausgeschlossen – darum die Backup-Erinnerung nach 14 Tagen.
- Datenformate: Zahlen mit Dezimalkomma, Datum `TT.MM.JJJJ`, Woche beginnt am Montag.
