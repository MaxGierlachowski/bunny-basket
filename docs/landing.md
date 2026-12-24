# Landing Page

`site/` liegt unter <https://maxgierlachowski.github.io/bunny-basket/>. Reines HTML ohne Build Schritt, wie bei Bunny Sip. `.github/workflows/pages.yml` prüft die Seiten und veröffentlicht sie bei jeder Änderung auf `main`.

Die Adressen von `privacy.html` und `delete-account.html` sind in beiden Stores eingetragen und müssen gleich bleiben.

Beim Veröffentlichen kommt `testflight.json` dazu, die nicht im Repo liegt ([Updates](updates.md)).

Vorschau: `cd site && python3 -m http.server`

## Regeln

- Keine externen Skripte, Schriften, Bilder, Cookies oder Tracker.
- Deutsch steht im HTML, Englisch daneben in `data-en` (`data-en-alt`, `data-en-label`, `data-en-href`). Die Seite startet in der Sprache des Browsers.
- Hell und dunkel über `prefers-color-scheme`, mit den Farben der App.
- `prefers-reduced-motion` schaltet den Einkauf des Hasen ab.
- Der Supermarkt nutzt die Reihenfolgen aus `shared/aisles.ts`. Ändert sich dort etwas, `ROUTES` in `index.html` anpassen.

## Dateien

- `assets/shots/`: Web Export der App im Demo Modus (`/demo?screen=heute|plan|rezepte|liste`), 390 × 844 bei Faktor 2. Die Tableiste ist per CSS nach unten gesetzt, wie in der nativen App.
- `assets/art/`: `app/assets/art`, freigestellt.
- `assets/food/`: Fluent Emoji aus `app/src/data/emoji.ts`.
- `assets/fonts/`: Nunito, auf lateinische Zeichen gekürzt.

Sobald die Apps in den Stores sind, die Zeile „Bald auch im App Store“ in `index.html` durch die beiden Links ersetzen.
