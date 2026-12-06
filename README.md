# Abizeitung

Eine gemeinsame Seite für den Jahrgang. Schüler suchen ihren Namen und geben einmalig ihren Steckbrief ab. Die Redaktion öffnet den Posteingang über den Knopf oben rechts. Dort kann sie Beiträge zuweisen und Abi-Texte als Entwurf speichern oder als fertig markieren. Passwort und Sitzungen werden im Backend geprüft. Eine Namensauswahl allein bestätigt die Identität eines Schülers nicht.

## Lokal ausprobieren

Node.js ab 22.13 verwenden. Unter Windows nutzt der Entwicklungsserver für SQLite bei Bedarf eine zweite installierte Node-Version aus dem Suchpfad.

```sh
npm ci
npm run dev
```

Die lokale Redaktion verwendet das beim ersten API-Aufruf erzeugte Passwort in `daten/redaktion-passwort.txt`. Das Häkchen beim Login gilt für 30 Tage. Der Entwicklungsserver speichert die Steckbriefe in `daten/abi.sqlite`. Für eine neue Installation die Namen in `daten/namen.txt` hinterlegen, einen vollständigen Namen pro Zeile. Mit `node scripts/roster.js` die Importdatei erzeugen und den Entwicklungsserver neu starten. Wiederholte Importe erhalten bestehende Zuordnungen.

## Online auf Cloudflare Workers Free

Frontend und API laufen unter derselben HTTPS-Adresse. Cloudflare D1 speichert die Daten. Nach der Veröffentlichung kann der lokale PC ausgeschaltet werden. Für die folgenden einmaligen Schritte ein kostenloses Cloudflare-Konto verwenden. Die lokale Namensliste erst hochladen, wenn sie online für die Suche freigegeben ist.

1. Im Projektordner anmelden und die Datenbank erstellen.

   ```sh
   npx wrangler@4 login
   npx wrangler@4 d1 create abi-zeitung --jurisdiction eu
   ```

2. Die ausgegebene `database_id` im vorhandenen Eintrag `d1_databases` in `wrangler.jsonc` ergänzen. Schema und Namensliste einspielen.

   ```sh
   node scripts/roster.js
   npx wrangler@4 d1 execute abi-zeitung --remote --file=server/schema.sql
   npx wrangler@4 d1 execute abi-zeitung --remote --file=daten/namen.sql
   ```

3. Bauen und veröffentlichen. Anschließend das eigene Redaktionspasswort auf die verdeckte Eingabeaufforderung hin eingeben. Bis zur Einrichtung des Passworts ist der Online-Redaktionszugang gesperrt.

   ```sh
   npm run build
   npx wrangler@4 deploy
   npx wrangler@4 secret put EDITOR_PASSWORD
   ```

4. Die von Wrangler ausgegebene HTTPS-Adresse auf einem zweiten Gerät öffnen. Namenssuche, Anmeldung und Abmeldung prüfen. Ein Git-Push allein veröffentlicht das Backend nicht.

Für eine spätere Aktualisierung erneut bauen und deployen. Bei Erreichen der Gratislimits können API-Anfragen zeitweise fehlschlagen. PDF-Vorschau und Buchexport sind weiterhin geplant.
