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

## Android APK

Jede Änderung an `app/` oder `shared/` baut eine APK (GitHub Actions, Artefakt „phone-apk“). Ein Tag mit Nummer (`001`, `002`, …) veröffentlicht sie als GitHub Release.

Releases sollten mit einem eigenen Upload Key signiert sein, sonst nimmt der Workflow den öffentlichen Debug Key (nur zum Testen; eine später richtig signierte APK installiert sich dann nicht über die Testversion). Einmalig anlegen und als GitHub Secrets hinterlegen:

```bash
keytool -genkeypair -v -keystore upload.jks -alias upload -keyalg RSA -keysize 4096 -validity 10000
base64 -w0 upload.jks   # Inhalt als Secret ANDROID_KEYSTORE_BASE64
                        # Passwort als Secret ANDROID_KEY_PASSWORD
```

Für App Store und Play Store: `npx expo prebuild` und dann ein signiertes AAB (`./gradlew bundleRelease`) bzw. ein Archiv in Xcode. Apple Health ist auf iOS noch nicht angebunden (Stub in `app/src/lib/health.ios.ts`).
