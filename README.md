# Globluff – fünf knifflige Geografie-Minispiele am Tag

Nordnung, Punktlandung, Geradewogs, Überflieger und Trilemma auf einem drehbaren Globus ohne Grenzen.
Bis zu 5.000 Punkte, für alle dieselbe Runde.

- `index.html`: Oberfläche (Deutsch und Englisch), Spielstand liegt nur im Browser
- `geo.js`: Kugelgeometrie, Wertung, Tageszählung
- `data/`: Karte und 500 vorberechnete Runden (365 Tage, danach von vorn, 135 zum Üben)
- `tools/build.js`: erzeugt `data/` aus Natural Earth 10m (gemeinfrei, deutsche Sicht der Grenzen)
- `lib/`, `fonts/`: liegen lokal, es wird nichts von fremden Servern geladen
- `keksdieb/`, `wackel/`: frühere Entwürfe

Kein Build nötig: Ordner auf einen beliebigen statischen Webspace legen.
Lokal starten: `python3 -m http.server`, Tests: `node --test`

**Wichtig nach dem Start:** Ein neuer Lauf von `tools/build.js` ändert alle Tagesrunden. Dann `v` in den Daten erhöhen, damit alte Antworten nicht falsch gewertet werden.
