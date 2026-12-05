# Abizeitung

Eine Seite mit Schülerformular und Redaktionsansicht. Die Vorschau läuft vollständig im Browser. Der React-Code liegt in `src/`.

## Lokal starten

Im Projektordner mit Node.js 20.19+ oder 22.12+:

```sh
npm ci
npm run dev
```

Die von Vite angezeigte Adresse öffnen. Unter **Redaktion** lautet das Demo-Passwort **redaktion**. „Diesen Browser 30 Tage merken“ merkt sich die Ansicht über einen Browserneustart hinweg. Ohne Häkchen gilt sie für die Tabsitzung. **Abmelden** entfernt die Auswahl.

Vorgemerkte Steckbriefe sind nur in diesem Tab sichtbar und verschwinden beim Neuladen. Das Demo-Passwort steuert die Oberfläche. Es eignet sich nicht zum Schutz echter Redaktionstexte.

Mit `npm run build` entsteht die statische Website in `dist/`. `npm run preview` zeigt diesen Build lokal an. Für diese Vorschau wird kein Python-Prozess benötigt.
