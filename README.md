<div align="center">
  <img src="site/assets/art/basket.webp" alt="" height="180">
  <h1>Bunny Basket</h1>
  <p><b>Vom Rezept bis zur Kassa.</b><br>Rezeptbuch, Wochenplan, Einkaufsliste nach Laufweg und Kalorien Tracker in einer App.</p>
  <p>
    <a href="https://maxgierlachowski.github.io/bunny-basket/">Website</a> ·
    <a href="https://github.com/MaxGierlachowski/bunny-basket/releases/latest">Android APK</a> ·
    <a href="docs/api.md">API</a> ·
    <a href="docs/mcp.md">MCP</a>
  </p>
</div>

<p align="center">
  <img src="site/assets/shots/today-de-light.webp" alt="Heute" width="23%">
  <img src="site/assets/shots/plan-de-light.webp" alt="Wochenplan" width="23%">
  <img src="site/assets/shots/recipes-de-light.webp" alt="Rezepte" width="23%">
  <img src="site/assets/shots/list-de-light.webp" alt="Einkaufsliste" width="23%">
</p>

*Bunny Basket is an open source recipe book, week plan, shopping list and calorie tracker in one app, made for households in Austria. The app speaks German and English. Issues and pull requests in English are welcome.*

## Was es kann

- **Rezepte:** eigene anlegen, per Link übernehmen oder entdecken, mit Kalorien und Makros pro Portion
- **Wochenplan:** Mahlzeiten einplanen und die Zutaten mit einem Tipp auf die Liste setzen
- **Einkaufsliste:** sortiert nach dem Laufweg österreichischer Supermärkte, lernt die eigene Filiale beim Abhaken
- **Kalorien:** Barcode, Rezept oder feste Mahlzeit loggen, auf Wunsch mit Health Connect
- **Haushalt:** Rezepte, Plan und Liste teilen, Tagebuch und Ziel bleiben privat
- **Buddy:** KI Helfer auf Wunsch, mit eigenem Schlüssel, verschlüsselt im Konto gespeichert. Ein Chat, der sich alles merkt, auf allen Geräten gleich, mit Websuche über den eigenen Anbieter (OpenAI, Anthropic, auch Claude hinter einer eigenen Adresse wie LiteLLM; Google nicht, weil Google verlangt, Suchergebnisse unverändert mit seinen Suchvorschlägen zu zeigen), Rückgängig und Bestätigung vor dem Löschen
- **Einstellungen im Konto:** Darstellung, Erinnerungen und KI kommen auf einem neuen Handy mit
- **KI-Agenten:** Claude und andere Agenten per [MCP](docs/mcp.md) verbinden

Trinken trackt die Schwester App [Bunny Sip](https://github.com/MaxGierlachowski/bunny-sip).

## Aufbau

| Ordner | Inhalt |
| --- | --- |
| `app/` | Expo App (SDK 59, Expo Router) für Android und iPhone |
| `shared/` | Gemeinsame Logik: Nährwerte, Laufwege, Einkaufsliste |
| `server/` | API mit Hono und SQLite auf Node 24 |
| `site/` | [Website](docs/landing.md) auf GitHub Pages |
| `store/` | Texte und Grafiken für App Store und Google Play |
| `docs/` | [API](docs/api.md), [MCP](docs/mcp.md), [Laufwege](docs/laufwege.md), [Nutzungsdaten](docs/analytics.md), [Updates](docs/updates.md), Website |

## Entwickeln

```bash
cd app && npm install && npm start       # App
cd server && npm install && npm run dev  # API auf :8787
```

Ohne Konto geht es im Demo Modus: auf dem ersten Bildschirm „Ohne Konto ansehen (Demo)“.

Vor einem Pull Request:

```bash
cd app && npm run lint && npm run typecheck && npm test
cd server && npm run typecheck && npm test
```

## Selbst betreiben

Du brauchst einen Server mit Docker und eine [Logto](https://logto.io) Instanz für die Anmeldung.

1. In Logto eine native App „Bunny Basket“ mit der Redirect URI `bunnybasket://callback` und eine API Ressource für deinen Server anlegen, zum Beispiel `https://basket.example.com/api`.
2. API starten und per Reverse Proxy mit HTTPS auf Port 8787 zeigen lassen:

   ```bash
   LOGTO_ENDPOINT=https://auth.example.com API_RESOURCE=https://basket.example.com/api docker compose up -d
   ```

3. App mit deinen Adressen bauen:

   | Variable | Beispiel |
   | --- | --- |
   | `EXPO_PUBLIC_API_URL` | `https://basket.example.com` |
   | `EXPO_PUBLIC_API_RESOURCE` | `https://basket.example.com/api` |
   | `EXPO_PUBLIC_LOGTO_ENDPOINT` | `https://auth.example.com` |
   | `EXPO_PUBLIC_LOGTO_APP_ID` | ID der nativen App in Logto |

4. Für KI-Agenten (MCP) `PUBLIC_URL` setzen und in Logto eine zweite API Ressource `https://basket.example.com/mcp` mit einer Berechtigung `bunny-basket` und eine „Dynamic app“ anlegen. `MCP_RESOURCE` und `MCP_SCOPES` nur setzen, wenn sie davon abweichen ([MCP](docs/mcp.md#selbst-betreiben)).

Die Daten liegen im Volume `/data`, auch die Rezeptbilder aus MCP.

### KI-Schlüssel

Buddy, Foto schätzen und Spracheingabe laufen mit dem eigenen Schlüssel der Person bei einem KI-Anbieter. Der Server speichert ihn verschlüsselt mit dem Konto (AES-256-GCM, `server/src/aiKeys.ts`), gebunden an Person, Zweck, Anbieter und Adresse. Die API zeigt nur, ob ein Schlüssel da ist, und seine letzten vier Zeichen. Wer den Server betreibt und das Geheimnis kennt, könnte die Schlüssel technisch entschlüsseln; das steht so auch in der Datenschutzerklärung.

Dafür braucht der Server das Geheimnis `AI_KEY_SECRET`, 32 zufällige Bytes in Base64:

```bash
openssl rand -base64 32
```

- Nicht gesetzt: Der Server startet und alles andere geht, nur Schlüssel speichern antwortet mit einer klaren Meldung (`AI_KEYS_UNAVAILABLE`).
- Falsches Format: Der Server startet nicht und sagt, wie das Geheimnis aussehen muss.
- Verloren oder geändert: Gespeicherte Schlüssel lassen sich nicht mehr lesen. Nichts stürzt ab; App und API sagen „Schlüssel bitte neu eingeben“ (`AI_KEY_UNREADABLE`), bis die Person ihn neu speichert. Das Geheimnis daher sicher aufbewahren, getrennt von den Backups von `/data`.

Eigene KI-Adressen müssen öffentliche https Adressen sein, geprüft beim Speichern und vor jeder Anfrage; Weiterleitungen werden nicht befolgt. Ein gespeicherter Schlüssel geht nur an den Anbieter und die Adresse, für die er gespeichert wurde: wer eines davon ändert, muss den Schlüssel neu eingeben. Anfragen von Builds bis 8 schicken den Schlüssel noch selbst mit; der Server nutzt ihn dann und speichert nichts. Auch für sie gilt die Prüfung der Adresse: wer bisher mit einem alten Build ein Modell im eigenen Netz angesprochen hat (zum Beispiel `http://192.168.1.20:11434` oder `localhost`), bekommt jetzt eine Ablehnung. Das ist gewollt, damit der Server nicht in sein eigenes Netz fragt; ein solches Modell braucht eine öffentliche https Adresse.

## Support Chat

„Schreib uns“ und „Feedback geben“ in den Einstellungen landen in einem selbst betriebenen [Chatwoot](https://www.chatwoot.com). Die App spricht nur mit der API (`server/src/support.ts`), die API mit Chatwoot. Nötig sind `CHATWOOT_URL`, `CHATWOOT_INBOX_IDENTIFIER` und `CHATWOOT_HMAC_TOKEN` einer API Inbox mit Identitätsprüfung, als Umgebungsvariablen oder in `/config/support.env`. Ohne sie blendet die App den Chat aus.

Der offizielle Server nutzt das gemeinsame Chatwoot aller Apps unter `https://support.hosting.home.mxgi.io`.

## Namen und Dienste

Kennungen stehen in kebab-case (`bunny-basket`), angezeigte Namen mit Leerzeichen („Bunny Basket“). Das gilt für Code, Doku, Logto und beide Stores. Ausnahmen:

| Name | Grund |
| --- | --- |
| `io.mxgi.bunnybasket` | Bundle ID und Paketname, in den Stores fest |
| `bunnybasket://callback` | Redirect URI, so in Logto eingetragen. Alle anderen Links nutzen `bunny-basket://` |
| `BunnyBasket` in `app/ios` | Projektname, den `expo prebuild` aus dem App Namen ableitet |
| Gespeicherte Schlüssel auf Geräten | Nie umbenennen, sonst gehen Daten verloren |

Nutzungsdaten gehen nur nach Zustimmung an das gemeinsame OpenPanel unter `https://analytics.hosting.home.mxgi.io/api`, Projekt „Bunny Basket“ ([Nutzungsdaten](docs/analytics.md)). Neue Arten von Daten vorher in Datenschutzerklärung und Store Angaben eintragen.

## Releases

| Workflow | Start | Ergebnis |
| --- | --- | --- |
| `Android APK` | Tag mit Nummer (`007`) | APK als GitHub Release |
| `iOS` | Tag mit Nummer oder von Hand | Build in TestFlight |
| `Google Play` | von Hand | Bundle im internen Test |

Nach einem Upload in TestFlight veröffentlicht `Website` die neue Build Nummer für den Hinweis in der App ([Updates](docs/updates.md)).

Vor jedem Upload in die Stores `ios.buildNumber` und `android.versionCode` in `app/app.json` erhöhen. Welche Secrets ein Workflow braucht, steht jeweils am Anfang der Datei. Ohne Secrets, also auch in Forks, entstehen unsignierte oder mit dem Debug Key signierte Testbuilds.

## Daten und Lizenzen

Copyright © 2026 MaxGierlachowski. Der Code steht unter der [GNU AGPL 3.0](LICENSE): Du darfst ihn nutzen, ändern und weitergeben. Wer eine geänderte Version verbreitet oder als Dienst anbietet, muss deren Code ebenfalls unter der AGPL offenlegen. Name, Logo und Hasen Grafiken (`app/assets`, `site/assets/art`, `store/graphics`) sind davon ausgenommen.

Für Beiträge gelten die Regeln in [CONTRIBUTING.md](CONTRIBUTING.md).

| Quelle | Lizenz |
| --- | --- |
| [Bundeslebensmittelschlüssel 4.0](https://blsdb.de), Max Rubner-Institut (`shared/bls-data.ts`, gekürzt auf Kalorien und Makros) | CC BY 4.0 |
| [Open Food Facts](https://world.openfoodfacts.org), live abgefragt | ODbL |
| [Fluent Emoji](https://github.com/microsoft/fluentui-emoji), Microsoft | MIT |
| [Nunito](https://github.com/googlefonts/nunito) | OFL 1.1 |

Rezepte von Chefkoch lädt der Server erst auf Anfrage, im Repo liegen keine. Bunny Basket ist ein unabhängiges Projekt und mit Chefkoch und den genannten Supermärkten nicht verbunden.
