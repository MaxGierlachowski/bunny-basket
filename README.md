# Bunny Basket 🐰🧺

Rezeptbuch, Wochenplan, Einkaufsliste nach Laufweg und Kalorien Tracker in einer App, für einen Haushalt in Österreich. Schwester App von Bunny Sip, gleicher Stack.

| Ordner | Inhalt |
| --- | --- |
| `app/` | Expo App (SDK 58, Expo Router) |
| `shared/` | Gemeinsame Logik für App und Server (Nährwerte, Laufwege, Einkaufsliste) |
| `server/` | API (Hono, Node 24, SQLite), Login über Logto, Deployment über Dokploy |
| `docs/` | Best Practices, UX Konzept, Erweiterung (Buddy, Backend, Health), Laufwege Österreich |

Das Design liegt in Doop (Canvas „Bunny Busket“, Seiten feature/mvp-app und feature/mvp-app · Dunkel).

## Entwickeln

```bash
cd app && npm install && npm start       # App
cd server && npm install && npm run dev  # API auf :8787
```

## Login

Eigene Logto Instanz in Dokploy (`auth.bunny-basket.hosting.home.mxgi.io`). Die App meldet sich als native App `bunnybasket://callback` an, die API prüft das Access Token für die Ressource `https://bunny-basket.hosting.home.mxgi.io/api`.

## Support Chat

„Schreib uns“ und „Feedback geben“ in den Einstellungen landen in einem selbst betriebenen Chatwoot. Die App spricht nur mit unserer API (`server/src/support.ts`), die API mit Chatwoot. Nötig sind `CHATWOOT_URL`, `CHATWOOT_INBOX_IDENTIFIER` und `CHATWOOT_HMAC_TOKEN` einer API Inbox mit Identitätsprüfung, als Umgebungsvariablen oder in `/config/support.env`. Ohne sie blendet die App den Chat aus.

## Android APK

Jede Änderung an `app/` oder `shared/` baut eine APK (GitHub Actions, Artefakt „phone-apk“). Ein Tag mit Nummer (`001`, `002`, …) veröffentlicht sie als GitHub Release.

Signiert wird mit dem gemeinsamen Upload Key aller Apps (Secrets `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`). Ohne die Secrets nimmt der Workflow den öffentlichen Debug Key, nur zum Testen.

## App Store und Google Play

| Workflow | Start | Ergebnis |
| --- | --- | --- |
| `iOS` (`ios.yml`) | Tag mit Nummer oder von Hand | signierter Build in TestFlight |
| `Google Play` (`play.yml`) | von Hand | AAB im Track `internal` |

Vor jedem Upload `ios.buildNumber` und `android.versionCode` in `app/app.json` erhöhen. Die Workflows nutzen nur die gemeinsamen Secrets (`ASC_KEY_ID`, `ASC_ISSUER_ID`, `ASC_KEY_P8`, `APPLE_TEAM_ID`, `IOS_DIST_P12`, `IOS_DIST_PASSWORD`, `PLAY_SERVICE_ACCOUNT_JSON` und die Android-Keystore-Secrets). Apple Health ist auf iOS noch nicht angebunden (Stub in `app/src/lib/health.ios.ts`).
