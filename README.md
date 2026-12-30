# Wackel – das tägliche Mikado

Ein Stapel pro Tag, für alle derselbe. Zehn Züge, so viele Punkte wie möglich.
Nur freie Stäbchen lassen sich ziehen, sonst wackelt es und der Zug ist weg.

- `index.html`: Oberfläche (Deutsch und Englisch), Spielstand liegt nur im Browser
- `engine.js`: Stapel-Generator und exakter Löser, ohne Abhängigkeiten
- `fonts/`: Schriften liegen lokal, es wird nichts von Google geladen

Kein Build nötig: Ordner auf einen beliebigen statischen Webspace legen.
Lokal starten: `python3 -m http.server`, Tests: `node --test`

**Wichtig nach dem Start:** Änderungen am Generator in `engine.js` ändern alle künftigen (und den heutigen) Stapel.
