# Abizeitung 2027

**Projekt in Entwicklung.** Die schematische Vorschau zeigt einen mobilen Steckbrief mit erfundenen Angaben.

![Schematische mobile Vorschau eines Steckbriefs mit Beispieldaten](docs/steckbrief-vorschau.svg)

Eine Webanwendung für den Abiturjahrgang 2027. Die Schülerinnen und Schüler füllen ihre Steckbriefe aus und laden Kindheitsfotos hoch. Die Redaktion pflegt im geschützten Bereich die längeren Texte und weitere Fotos für die gedruckte Abizeitung.

## Funktionen

- **Steckbriefe** mit Namenssuche, Zeichenzählern, Platzprüfung und Wappen passend zum Leistungsfach.
- **Fotos** mit Zuschneidevorschau und Komprimierung im Browser vor dem Hochladen.
- **Redaktion** mit Anmeldung und einem Filter für vorhandene oder fehlende Abi-Texte.
- **PDF-Export** mit Kart-Vorschau für einzelne Personen, eine Auswahl oder den ganzen Jahrgang.
- **Gleichzeitige Bearbeitung** mit Versionsprüfung beim Speichern. Bei einem Konflikt bleiben die eigenen Eingaben im Formular erhalten.

## Aufbau

| Bereich | Technik |
| --- | --- |
| Oberfläche | React, JavaScript und Vite |
| API | JavaScript-Worker auf Cloudflare Pages ([`server/worker.js`](server/worker.js)) |
| Datenbank | Cloudflare D1 im Betrieb, SQLite in der lokalen Entwicklung |
| Tests | Node.js-Testmodul mit Testdaten für Steckbriefe, Redaktionszugriff und parallele Abgaben |

Öffentliche Steckbriefe können von Personen mit Link zur Website gelesen werden. Beim ersten Speichern ordnet die API den Steckbrief einer zufällig erzeugten Browserkennung zu. Weitere Änderungen am eigenen Steckbrief sind über denselben Browser möglich, solange die Kennung in IndexedDB erhalten bleibt. Die Namensauswahl dient der Zuordnung. Der Redaktionsbereich verwendet eine separate Anmeldung. Die API prüft die Sitzung beim Zugriff auf Redaktionstexte und Redaktionsfotos.

## Lokal ausprobieren

Voraussetzung ist Node.js ab 22.13. Die folgenden Befehle gelten für einen **frischen Klon**. Verwende zum Ausprobieren erfundene Namen.

```sh
npm ci
node -e "require('node:fs').mkdirSync('daten', { recursive: true })"
```

Lege `daten/namen.txt` mit einem vollständigen Namen pro Zeile an, zum Beispiel `Nora Beispiel`. Importiere die Liste und starte Vite.

```sh
node scripts/roster.js
npm run dev
```

Öffne die Adresse, die Vite im Terminal ausgibt. Die API legt beim ersten Aufruf das lokale Redaktionspasswort in `daten/redaktion-passwort.txt` an. Die lokale Datenbank liegt unter `daten/abi.sqlite`. Der gesamte Ordner `daten/` bleibt lokal und wird von Git ignoriert.

## Tests und Build

```sh
node --test server/backend.test.js server/print.test.js
node scripts/build-pages.js
```

Der Backendtest verwendet eine temporäre SQLite-Datenbank mit erfundenen Daten. Das Buildskript schreibt die Oberfläche und den Worker nach `dist/`.

## Veröffentlichung

Der GitHub-Actions-Workflow für `main` führt den Backendtest aus, baut die Anwendung und veröffentlicht sie bei Cloudflare Pages. Dafür benötigt er das Repository-Secret `CLOUDFLARE_API_TOKEN` mit Schreibrechten für Cloudflare Pages und D1. Die bestehende Online-Namensliste und das hinterlegte Redaktionspasswort bleiben bei einem regulären Update erhalten.

Für die Ersteinrichtung mit Import der Namensliste steht `npm run online` zur Verfügung. Dafür erfolgt die Cloudflare-Anmeldung im Browser. Das Skript prüft nach dem Veröffentlichen die Erreichbarkeit, die Redaktionsanmeldung und den Zugriffsschutz für Abi-Texte.

Die Anwendung läuft auf [abi-zeitung.pages.dev](https://abi-zeitung.pages.dev).

## Druckvorbereitung

Nach der Anmeldung öffnet **Redaktion → PDF-Export** die Druckvorschau unter `#druck`. Ein Klick auf einen Namen zeigt die zugehörige Doppelseite. Die Kontrollkästchen stellen eine Auswahl zusammen. Über **Umfang** lässt sich auch der alphabetisch sortierte Jahrgang als eine Datei exportieren. Der Filter **Druckbereit** mit **Treffer auswählen** übernimmt alle Beiträge mit vollständigen Angaben, beiden Fotos, Abi-Text und fehlerfreiem Drucklayout in die Auswahl. Mit **Auswahl leeren** lässt sich eine bestehende Auswahl vorher zurücksetzen.

Die Ansicht verwendet A4 quer. Die beiden Druckformate enthalten 3 mm Beschnitt und CMYK-Fotos. Bei Einzelseiten steht der Steckbrief links und der Abi-Text rechts. Im Buch sollte der erste Steckbrief auf einer geraden Seite beginnen. Die PDF entsteht im Browser. Für den ganzen Jahrgang mit Fotos empfiehlt sich ein Computer.

Das Formular und die API teilen sich die Zeichenlimits aus `src/fields.json`. Ältere längere Angaben können erhalten bleiben oder gekürzt werden. Das Layout prüft zusätzlich Zeilenumbrüche und darstellbare Zeichen. Bei Platzproblemen oder fehlenden Schriftzeichen zeigt die Vorschau die betroffenen Namen und verhindert einen unvollständigen Export. Unvollständige Beiträge lassen sich zur Durchsicht exportieren. Fehlende Inhalte bleiben leer.

Die Fotos sind 80 mm hoch. Das Kindheitsfoto behält 4:5, das Redaktionsfoto 3:4. Die längeren Antworten stehen unter ihren Beschriftungen über die volle Textbreite. Maximal 220 Zeichen sind für das beste Schulerlebnis, 140 für Zukunftspläne und 90 für das Lebensmotto vorgesehen. Wohnort bleibt bei 50 und Abi-Text bei 2500 Zeichen.

Die ursprünglichen Gestaltungsvorlagen, Logo-Entwürfe und lokalen Druckdateien bleiben auf dem Arbeitsrechner. Für die Webanwendung sind deren eigenständige Dateien unter `src/print/` versioniert.

## Beispiel: Steckbrief bis zur druckfertigen Seite

Verwende hierfür ausschließlich eine lokale Testdatenbank mit erfundenen Daten (siehe Einrichtung oben), nicht die echte Namensliste.

1. Wähle im Steckbrief die Testperson Nora Beispiel und beispielsweise Bio als Leistungskurs.
2. Trage einen Wohnort und Beispielantworten ein: Schulerlebnis „Gemeinsame Exkursion“, Zukunftsplan „Biologie studieren“, Motto „Neugierig bleiben“. Der Zeichenzähler zeigt die verbleibende Länge. Lade ein eigenes Testbild hoch, passe den Ausschnitt an und speichere.
3. Öffne denselben Steckbrief im selben Browser erneut. Prüfe, ob Antworten und Foto erhalten sind.
4. Öffne die Redaktion, melde dich mit dem lokal erzeugten Redaktionspasswort an und ergänze den Abi-Text und das Redaktionsfoto. Speichere den Beitrag und prüfe in der Übersicht, ob der Abi-Text als vorhanden angezeigt wird.
5. Öffne den PDF-Export, wähle nur die Testperson aus und kontrolliere beide Seiten. Bei fehlendem Platz kürze die betroffene Antwort; bei Problemen mit Fotos oder Zeichen zeigt die Vorschau einen Hinweis.
6. Exportiere zunächst einen einzelnen Beitrag. Prüfe die Reihenfolge der beiden Seiten, Bildausschnitte und Lesbarkeit, bevor du den ganzen Testjahrgang exportierst.

### Für Entwickler: Wo ändere ich was?

| Aufgabe | Datei |
| --- | --- |
| Felder, Fragen und Zeichenlimits | [src/fields.json](src/fields.json) |
| Steckbrief-Eingabe | [src/ProfileForm.jsx](src/ProfileForm.jsx) |
| Redaktion | [src/Redaktion.jsx](src/Redaktion.jsx) |
| Fotoverarbeitung | [src/PhotoSection.jsx](src/PhotoSection.jsx), [src/photoSettings.js](src/photoSettings.js) |
| PDF-Seitenaufteilung | [src/print/layout.js](src/print/layout.js) |
| Export | [src/print/pdf.js](src/print/pdf.js) |
| API und Datenbankzugriffe | [server/worker.js](server/worker.js) |
| Layout- und API-Tests | [server/print.test.js](server/print.test.js), [server/backend.test.js](server/backend.test.js) |

Bei Änderungen an Zeichenlimits immer auch die PDF-Vorschau mit langen Beispielantworten kontrollieren. Die Tests benötigen Node.js 22.13 oder neuer; Node 20 unterstützt das verwendete node:sqlite-Modul nicht.
