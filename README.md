# Abizeitung

Eine gemeinsame Seite für den Jahrgang. Über die Namenssuche kann jeder mit dem Link alle Steckbriefe lesen. Beim ersten erfolgreichen Speichern einer Änderung bindet der Server die zufällig erzeugte Browserkennung an den gewählten Schüler. Weitere Änderungen dieses Browsers sind nur für diesen Steckbrief möglich. Die Kennung liegt in IndexedDB und gilt über Tabs und Browserneustarts hinweg, solange die Website-Daten erhalten bleiben. Beim Speichern prüft der Server die Feldgrenzen. Geöffnete Ansichten prüfen alle acht Sekunden und beim Zurückkehren auf Änderungen. Bei gleichzeitig bearbeiteten Fassungen bleiben eigene Eingaben bis zur Konfliktauflösung im Formular. Nach der Anmeldung kann die Redaktion jeden Steckbrief über die Namenssuche öffnen und die Antworten zusammen mit dem Abi-Text über „Steckbrief senden“ speichern. Der Abi-Text ist nur für die Redaktion sichtbar. Passwort und Sitzungen werden im Backend geprüft. Eine Namensauswahl allein bestätigt die Identität eines Schülers nicht.

## Lokal ausprobieren

Node.js ab 22.13 verwenden. Unter Windows nutzt der Entwicklungsserver für SQLite bei Bedarf eine zweite installierte Node-Version aus dem Suchpfad.

```sh
npm ci
npm run dev
```

Die lokale Redaktion verwendet das beim ersten API-Aufruf erzeugte Passwort in `daten/redaktion-passwort.txt`. Das Häkchen beim Login gilt für 30 Tage. Der Entwicklungsserver speichert die Steckbriefe in `daten/abi.sqlite`. Für eine neue Installation die Namen in `daten/namen.txt` hinterlegen, einen vollständigen Namen pro Zeile. Mit `node scripts/roster.js` die Importdatei erzeugen und den Entwicklungsserver neu starten. Wiederholte Importe erhalten bestehende Zuordnungen.

## Online bei Cloudflare

GitHub Actions testet und veröffentlicht Änderungen nach einem Push auf `main`.
Dafür im GitHub-Repository unter **Settings → Secrets and variables → Actions**
das Repository-Secret `CLOUDFLARE_API_TOKEN` anlegen. Der Token braucht für
das Cloudflare-Konto die Berechtigungen **Cloudflare Pages → Edit** und **D1 → Edit**.
Die bestehende Online-Namensliste und das bei Cloudflare hinterlegte Redaktionspasswort werden bei diesen Updates weiterverwendet.

Das Projekt `abi-zeitung` verwendet Cloudflare Pages und die bereits erstellte D1-Datenbank in der EU. Zur Veröffentlichung im Projektordner ausführen:

```sh
npm run online
```

Die Cloudflare-Anmeldung im Browser bestätigen. Der Befehl baut die Website, importiert die freigegebenen Namen, richtet das geheime Redaktionspasswort ein und veröffentlicht das Frontend samt API. Er prüft anschließend die Startseite, die öffentliche Namenssuche, die Redaktionsanmeldung und den Zugriffsschutz für Abi-Texte. Erst bei erfolgreicher Prüfung erscheint die Meldung **Online geprüft**.

Die Produktionsadresse ist https://abi-zeitung.pages.dev. Das zufällig erzeugte Passwort steht lokal in `daten/redaktion-online.txt`. Vor einer erneuten Veröffentlichung diese Datei aufbewahren. Weitere Veröffentlichungen mit derselben Namensliste behalten die Steckbriefe und Redaktionsentwürfe.

PDF-Vorschau und Buchexport sind weiterhin geplant.
