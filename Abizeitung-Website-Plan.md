# Plan für die Website der Abizeitung

Die Website hat eine einzige Seite mit einer gemeinsamen Datenbank. Die Schüler füllen dort ihren Steckbrief aus. Ein Passwort schaltet auf derselben Seite alle Redaktionsfunktionen frei. Den längeren Abi-Text schreibt die Redaktion. Er soll bis zum Erscheinen der Abizeitung eine Überraschung bleiben.

## 1. Öffentliches Schülerformular

Die Bildvorlage im Projektordner enthält sechs beschriftete Felder. Für die gedruckte Doppelseite kommen wie besprochen Name und Wohnort hinzu.

| Angabe pro Person | Geplante Erfassung |
|---|---|
| Name | So, wie er im Buch stehen soll |
| Wohnort | Ortsname |
| Lieblingscharakter | Kurze Textantwort |
| Bestes Schulerlebnis | Textantwort |
| W-Seminar | Auswahl aus der Seminarliste. Das gewählte Seminar bestimmt das Wappen. |
| Zukunftspläne | Textantwort |
| Geburtstag | Offen sind Tag und Monat oder das vollständige Datum mit Jahr |
| Lebensmotto | Textantwort |
| Leistungsfach | Auswahl aus PuG, Wirtschaft, Englisch, Bio, Latein und Sport |

Für jedes W-Seminar wird das zugehörige Wappen einmal hinterlegt. Sobald ein Schüler sein W-Seminar auswählt, zeigt das Formular dieses Wappen an. Die Buchvorlage verwendet dieselbe Zuordnung. Das Leistungsfach wird separat gespeichert.

Links oben sind **zwei unbeschriftete Bilderrahmen**. Welche Bilder dort erscheinen sollen und wer sie bereitstellt, ist offen. Falls individuelle Fotos vorgesehen sind, wird jedes Foto dem passenden Steckbrief und Rahmen zugeordnet.

## 2. Passwortgeschützter Bereich auf derselben Seite

1. Ein Redaktionsmitglied gibt im Abschnitt **Redaktion** das Passwort ein.
2. In der Übersicht sieht die Redaktion alle eingegangenen Steckbriefe und weist jedem Beitrag eine zuständige Person zu.
3. Diese Person schreibt den Abi-Text, speichert ihn als Entwurf und kann später daran weiterarbeiten.
4. Nach Abschluss markiert sie den Text als **fertig**.

Nur angemeldete Redaktionsmitglieder dürfen die Abi-Texte, die Buchvorschau und das PDF abrufen. Der Server prüft die Berechtigung bei jedem Abruf. Das gilt auch beim direkten Öffnen eines PDF-Links.

## Buchvorschau und PDF-Export

Die Redaktion öffnet die Vorschau im freigeschalteten Bereich. Die Bildvorlage zeigt eine Doppelseite. Links sind die Bilderrahmen und die Steckbriefangaben, rechts ist eine große unbeschriftete Fläche. Im geplanten Buchlayout steht dort der Abi-Text. Die Druckvorlage kombiniert die gespeicherten Angaben mit dem zugeordneten Wappen und dem Redaktionstext.

Die Vorschau zeigt das spätere Drucklayout. Bei der betroffenen Buchseite ist erkennbar, ob der Abi-Text fehlt, noch ein Entwurf ist oder über den vorgesehenen Platz hinausgeht. So kann die zuständige Person den Text vor dem Export ergänzen oder kürzen. Anschließend erzeugt die Redaktion mit einem Export **ein gemeinsames PDF mit allen Buchseiten**.

## Budget und gleichzeitige Nutzung

Für den Betrieb der Website gilt ein festes Budget von **0 €**. Das umfasst Hosting, Adresse der Website, Datenbank, Anmeldung, Buchvorschau und PDF-Export. Bei der Auswahl prüfen wir, ob das kostenlose Angebot die erwartete Nutzung abdeckt und ob sich automatische Zusatzkosten ausschließen lassen.

**100 Personen sollen gleichzeitig aktiv arbeiten können.** Vor der Freigabe prüfen wir das im vorgesehenen kostenlosen Tarif mit erfundenen Testdaten:

- 100 Schüler öffnen das Formular, wählen ihr Seminar und schicken ihre ausgefüllten Steckbriefe gleichzeitig ab. Jede Abgabe erhält eine Bestätigung und erscheint genau einmal mit den richtigen Angaben in der Redaktionsübersicht.
- Bei einem zweiten Durchlauf füllen Schüler Formulare aus, während die Redaktion Entwürfe speichert, die Vorschau öffnet und ein gemeinsames PDF erzeugt. Insgesamt sind wieder 100 Personen aktiv. Abgaben und Entwürfe müssen vollständig gespeichert werden, auch während des Exports.

Als vorläufigen Richtwert für die Bedienung schlagen wir vor, dass mindestens 95 von 100 Abgaben innerhalb von drei Sekunden bestätigt werden. Die tatsächlichen Zeiten und die Vollständigkeit der Daten prüfen wir beim Lasttest.

## Nächste Entscheidungen

1. Welche Bilder gehören in die zwei Rahmen und wer stellt sie bereit?
2. Soll der Geburtstag mit Jahr erscheinen? Welche Angaben sind freiwillig?
3. Können Schüler ihre Angaben nach dem Absenden selbst ändern, oder übernimmt die Redaktion spätere Korrekturen?
4. Welches Druckformat und welche Reihenfolge sollen die Buchseiten haben?
