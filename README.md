# Dartulator

Darts rechnen lernen, Schritt für Schritt: Feldwerte, Zahlenring, Aufnahmen, Restpunkte und Checkouts.

**Direkt loslegen: https://benjaminerl.github.io/dartulator/**

Gebaut fürs Smartphone im Hochformat. Über das Browser-Menü „Zum Startbildschirm hinzufügen“ startet es wie eine App und läuft auch ohne Netz.

## Was du trainierst

| Stufe | Inhalt |
| --- | --- |
| 1. Feldwerte | Doppel, Triple und Bull auswendig, vorwärts (T17 = 51), rückwärts (51 = T17) und auf Zeit |
| 2. Zahlenring | Zahlen auf dem Board ohne Zahlenring finden, benennen und punktgenau treffen |
| 3. Aufnahme zählen | Zwei und drei Darts addieren, zuletzt direkt vom Board abgelesen |
| 4. Rest rechnen | Von 501 abziehen, bis zum kompletten Leg |
| 5. Checkouts | Vom einzelnen Doppel bis zur 170, dazu die Bogey-Zahlen |
| 6. Am Oche | Doppel verfehlt, umplanen, Doppel stellen, ein Leg als Schreiber mitzählen |

Jedes Level gibt bis zu drei Darts: einen ab 75 % richtig, zwei ab 90 %, drei für fehlerfrei und schnell genug. Alle Level sind von Anfang an offen.

Checkouts gibst du auf zwei Arten ein: Felder auswählen oder direkt aufs Board tippen, dort auf Wunsch ohne Zahlenring. Jeder gültige Weg zählt. Weicht er vom üblichen ab, siehst du beide.

Beim ersten Aufruf legst du deinen **Spieler** an: Name, eine von sechs Frisuren und die Farben von Haaren und Trikot. Im **Highscore-Modus** spielst du unter deinem Namen um den besten Platz der Bestenliste. Die Aufgaben werden von Runde zu Runde schwerer, schnelle Antworten bringen bis zu doppelte Punkte, und nach drei Fehlern ist Schluss. Pro Name gibt es einen Eintrag, den nur eine höhere Punktzahl ersetzt. Die Liste ist online und für alle dieselbe. Ohne Netz wartet dein Ergebnis auf dem Gerät und wird später nachgetragen.

Dazu kommen die **Tagesrunde** (12 gemischte Aufgaben), **Blitz** (60 Sekunden), **Wackler** (was zuletzt danebenging) und ein Nachschlagebereich mit Board und Checkout-Tabelle.

Der Lernstand liegt nur im Browser auf deinem Gerät. Es gibt kein Konto und keine Cookies. Nur der Highscore-Modus geht online: Er speichert Name, Figur, Punkte und Zeitpunkt in einer Datenbank bei Cloudflare in der EU, sichtbar für alle.

## Entwickeln

Reines HTML, CSS und JavaScript, kein Build-Schritt.

```sh
npm start   # http://localhost:4173 (braucht Python)
npm test    # Node 22.13 oder neuer
```

| Datei | Aufgabe |
| --- | --- |
| `js/darts.js` | Felder, Zahlenring, Checkout-Tabelle und -Prüfung |
| `js/levels.js` | Stufen, Level und die Generatoren der Aufgaben |
| `js/session.js` | Ablauf und Wertung einer Runde |
| `js/highscore.js` | Highscore-Modus: Runden und Punkte |
| `js/avatar.js` | Die Spielerfigur |
| `js/scores.js`, `js/online.js` | Regeln der Bestenliste und die Verbindung zum Server |
| `server/` | Server der Bestenliste |
| `js/geometry.js`, `js/board.js` | Maße, Treffererkennung und Zeichnung der Scheibe |
| `js/screens/` | Die einzelnen Ansichten |

Ein neues Level ist ein weiterer Eintrag in `STAGES` in `js/levels.js`. Kommt eine Datei dazu, gehört sie auch in die Liste in `sw.js`, damit sie offline verfügbar ist.

### Online-Bestenliste

`server/` ist ein kleiner [Cloudflare Worker](https://developers.cloudflare.com/workers/) mit einer D1-Datenbank. Er benutzt dieselben Regeln für Namen und Punkte wie die App (`js/scores.js`).

```sh
cd server
npm install
npm run dev      # http://localhost:8787, die App benutzt ihn unter http://localhost:4173
npm run migrate  # Änderungen an der Datenbank online übernehmen
npm run deploy   # neue Fassung veröffentlichen
```

Einen Eintrag löschen, der Name steht dabei in Kleinbuchstaben:

```sh
npx wrangler d1 execute dartulator --remote --command "DELETE FROM scores WHERE key = 'benny'"
```

Die Punkte berechnet das Handy. Der Server lehnt nur Unmögliches ab und bremst zu viele Anfragen, sicher gegen Schummeln ist die Liste nicht.

Die Adresse steht in `js/server.js`. Ist sie leer, bleibt die Bestenliste auf dem Gerät.

Schrift: [Archivo](https://github.com/Omnibus-Type/Archivo), SIL Open Font License (`fonts/OFL.txt`).
