# Keksdieb – das tägliche Logikspiel

„Wer hat den Keks aus der Dose geklaut?“ Jedes Kind sagt etwas, manche lügen.
Drei Rätsel am Tag (4, 6 und 8 Kinder), für alle dieselben, immer genau eine Lösung.

- `index.html`: Oberfläche (Deutsch und Englisch), Spielstand liegt nur im Browser
- `engine.js`: Generator, Löser und Erklärungen, ohne Abhängigkeiten
- `fonts/`: Schriften liegen lokal, es wird nichts von Google geladen
- `wackel/`: der erste Entwurf, tägliches Mikado

Kein Build nötig: Ordner auf einen beliebigen statischen Webspace legen.
Lokal starten: `python3 -m http.server`, Tests: `node --test`

**Wichtig nach dem Start:** Änderungen am Generator in `engine.js` ändern alle Tagesrätsel. Die Schwierigkeit steht dort in `LEVELS`.
