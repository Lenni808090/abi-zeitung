# Abizeitung

Alle nutzen dieselbe Seite. Im Abschnitt **Redaktion** schaltet das Passwort die Redaktionsfunktionen frei. Im Grundgerüst sieht die Redaktion dort den Eingangszähler. Beim ersten Start entsteht eine leere SQLite-Datenbank.

## Lokal starten

1. Im Projektordner `python app.py` ausführen (Python 3, keine Zusatzpakete).
2. Ein Redaktionspasswort für diesen Start eingeben.
3. Im Browser <http://127.0.0.1:8000> öffnen. Unter **Redaktion** das Passwort eingeben und **Freischalten** wählen. **Abmelden** sperrt den Bereich wieder.

Zum Beenden im Terminal Strg+C drücken. Die Datenbank bleibt im lokalen Ordner `daten/`. Der Server lauscht nur auf diesem Computer.

Der weitere Funktionsumfang steht im [Website-Plan](Abizeitung-Website-Plan.md).
