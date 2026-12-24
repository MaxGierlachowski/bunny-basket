# Hinweis auf Updates

Gibt es dort, wo die App installiert wurde, eine neuere Version, zeigt sie einen Dialog und führt zum Update.

| Installiert über | Neueste Version | Dialog | Ziel |
| --- | --- | --- | --- |
| Google Play (auch interner Test) | Play In-App Updates | von Google, danach „Update geladen“ | lädt im Hintergrund, dann Neustart |
| App Store | `itunes.apple.com/lookup`, Land des Geräts, sonst Österreich | unserer | App Store Seite |
| TestFlight | [`testflight.json`](https://maxgierlachowski.github.io/bunny-basket/testflight.json) | unserer | TestFlight |
| APK, Xcode, Simulator, Web | keine | keiner | |

- `app/src/lib/updates.ts`: Herkunft, Vergleich, Zeitpunkt und Dialoge.
- `app/modules/store-updates/`: kleines Expo Modul. Android bindet Googles Bibliothek `com.google.android.play:app-update` ein (Play Core SDK Terms, nicht Open Source), iOS liest nur, woher die App kommt.

**Wann:** beim Start und bei jeder Rückkehr, höchstens alle 15 Minuten, und nur auf den vier Tabs ohne offene Tastatur oder anderen Dialog. Nach einer Frage ist zu dieser Version einen Tag Ruhe, egal wie die Antwort war. Offline und bei Fehlern passiert nichts.

**TestFlight erkennen:** Der Beleg heißt dort `sandboxReceipt`, im App Store `receipt`. Builds aus Xcode haben zusätzlich ein `embedded.mobileprovision` und zählen nicht.

## testflight.json

Apple bietet dafür keine öffentliche Abfrage. Der Ablauf nach einem Upload:

1. `ios.yml` lädt den Build hoch. Der Job `testflight` wartet bis zu 60 Minuten, bis Apple ihn verarbeitet hat und interne Tester ihn installieren können (`tools/testflight.mjs wait`).
2. Er startet `pages.yml`. Dort schreibt `tools/testflight.mjs latest` die Datei, zum Beispiel `{"version":"1.0.0","build":6}`, und die Website geht online.

Es entsteht kein Commit, also auch kein weiterer Build. Jede Veröffentlichung der Website fragt neu ab. Antwortet Apple nicht, bleibt die veröffentlichte Datei. Wird ein Build erst später für Tester freigegeben, `Website` von Hand starten.

Die Datei nennt den neuesten Build für **interne** Tester. Kommen externe Tester dazu, deren Builds erst durch Apples Prüfung müssen, `tools/testflight.mjs` anpassen (`externalBuildState`).

## Testen

`npm test` prüft Vergleich, Herkunft, „Später“ und die Dialoge mit nachgestellten Stores. Echt geht es nur über die Stores, und erst ab der ersten Version, die diesen Code enthält:

- **Google Play:** diese Version aus dem internen Test installieren, dann eine mit höherem `versionCode` hochladen. Play braucht oft eine Weile; die Play Store Seite der App einmal öffnen hilft. App öffnen, auf „Heute“ ein paar Sekunden warten.
- **TestFlight:** diese Version aus TestFlight installieren, die nächste hochladen, warten bis `testflight.json` sie nennt (bis zu 10 Minuten Cache), App öffnen.
- **App Store:** erst nach der Veröffentlichung.
