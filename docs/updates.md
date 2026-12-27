# Hinweis auf Updates

Gibt es dort, wo die App installiert wurde, eine neuere Version, zeigt sie einen Dialog und führt zum Update.

| Installiert über | Neueste Version | Dialog | Ziel |
| --- | --- | --- | --- |
| Google Play (auch interner Test) | Play In-App Updates | von Google | lädt im Hintergrund, Banner mit Fortschritt, dann „Installieren“ |
| App Store | `itunes.apple.com/lookup`, Land des Geräts, sonst Österreich | unserer | App Store Seite |
| TestFlight | [`updates.json`](https://maxgierlachowski.github.io/bunny-basket/updates.json) | unserer | TestFlight |
| APK, Xcode, Simulator, Web | keine | keiner | |

Die Logik (Herkunft, Vergleich, „Später“, Googles Bibliothek `com.google.android.play:app-update` unter den Play Core SDK Terms, nicht Open Source) kommt aus [app-kit](https://github.com/MaxGierlachowski/app-kit), das alle unsere Apps teilen. Hier stehen nur Adresse, Zeitpunkt und Dialoge: `app/src/lib/updates.ts`.

**Wann:** beim Start und bei jeder Rückkehr, höchstens alle 15 Minuten, und nur auf den vier Tabs ohne offene Tastatur oder anderen Dialog. Nach einer Frage ist zu dieser Version einen Tag Ruhe, egal wie die Antwort war. Offline und bei Fehlern passiert nichts.

**Banner:** Nach dem Ja zu Googles Dialog steht über der Tableiste, wie weit der Download ist, und danach „Installieren“ (`app/src/components/UpdateBanner.tsx`). Es bleibt bis zur Installation, auch nach einem Neustart der App. TestFlight und App Store laden selbst und melden der App keinen Fortschritt, dort gibt es keinen Banner.

**TestFlight erkennen:** Der Beleg heißt dort `sandboxReceipt`, im App Store `receipt`. Builds aus Xcode haben zusätzlich ein `embedded.mobileprovision` und zählen nicht.

## updates.json

Apple bietet dafür keine öffentliche Abfrage. Der Ablauf nach einem Upload:

1. `ios.yml` lädt den Build hoch. Der Job `testflight` wartet bis zu 90 Minuten, bis Apple ihn verarbeitet hat und interne Tester ihn installieren können (Aktion `update-feed` aus app-kit).
2. Er startet `pages.yml`. Dort schreibt dieselbe Aktion die Datei, und die Website geht online.

Es entsteht kein Commit, also auch kein weiterer Build. Jede Veröffentlichung der Website fragt neu ab. Antwortet Apple nicht, bleibt die veröffentlichte Datei. Wird ein Build erst später für Tester freigegeben, `Website` von Hand starten.

Die Datei nennt den neuesten Build für **interne** Tester. Kommen externe Tester dazu, deren Builds erst durch Apples Prüfung müssen, die Aktion in app-kit anpassen (`externalBuildState`).

## Testen

Vergleich, Herkunft und „Später“ prüfen die Tests von app-kit, `npm test` prüft hier Zeitpunkt und Dialoge. Echt geht es nur über die Stores, und erst ab der ersten Version, die diesen Code enthält:

- **Google Play:** diese Version aus dem internen Test installieren, dann eine mit höherem `versionCode` hochladen. Play braucht oft eine Weile; die Play Store Seite der App einmal öffnen hilft. App öffnen, auf „Heute“ ein paar Sekunden warten.
- **TestFlight:** diese Version aus TestFlight installieren, die nächste hochladen, warten bis `updates.json` sie nennt (bis zu 10 Minuten Cache), App öffnen.
- **App Store:** erst nach der Veröffentlichung.
