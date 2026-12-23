# Nutzungsdaten (OpenPanel)

Die App sendet, nur mit Zustimmung, an das gemeinsame OpenPanel aller Apps: Dashboard
<https://analytics.hosting.home.mxgi.io>, API `https://analytics.hosting.home.mxgi.io/api`. OpenPanel läuft direkt in
Dokploy und gehört nicht zu diesem Repository. Bunny Basket hat dort ein eigenes Projekt „Bunny Basket“ mit dem
Schreib-Client „App“ (`f3cd839c-83bc-4f36-b3f5-683e2d7f8afb`, steht in `app/src/lib/analytics.ts`). Der Client darf nur
Events senden und braucht zusätzlich sein Secret im Header `openpanel-client-secret`.

## So funktioniert es

- `app/src/lib/analytics.ts`: `track(name, props)` legt ein Event in eine Warteschlange und sendet sie an OpenPanel.
  Opt-in: die Frage kommt beim ersten Start (`app/src/components/ConsentSheet.tsx`, über allen Seiten, auch vor der
  Anmeldung), der Schalter steht unter Einstellungen → „Nutzungsdaten teilen“. Vor einem Ja verlässt nichts das Handy, ein
  Nein (oder Schließen) verwirft alles. Die Kennung ist eine Zufallsnummer, die nur bei Zustimmung existiert und beim
  Widerruf gelöscht wird, nie die Konto-ID. Wer nein sagt, fehlt in allen Zahlen; echte Downloads stehen in App Store
  Connect und der Play Console.
- `app/src/lib/tracking.ts`: `app_installed`, `app_opened` und `screen_view` (Route als Muster, z.B. `/recipe/[id]`, nie
  mit Ids), im Root Layout eingehängt.
- **Nie senden:** Rezepte (Namen, Zutaten, Schritte, Links), Einträge der Einkaufsliste, Essen, Mengen, Kalorien,
  Körperdaten, Namen (Person und Haushalt), Einladungscodes, E-Mail-Adressen, Konto-Ids, Nachrichten an Buddy, Server-
  Adressen und andere Texte, die jemand eintippt. Nur Arten (`source`), Mahlzeiten (`slot`), Anzahlen und Ja/Nein. Eine
  neue Art von Daten braucht vorher eine Änderung in `site/privacy.html` und den Store Angaben (unten).
- Nur Builds mit `EXPO_PUBLIC_ANALYTICS_URL` **und** `EXPO_PUBLIC_ANALYTICS_SECRET` senden. Die Release Workflows
  (`ios.yml` beim Hochladen in TestFlight, `android.yml`, `play.yml`) nehmen die Repository Variable `ANALYTICS_URL`
  (Standard `https://analytics.hosting.home.mxgi.io/api`) und das Repository Secret `ANALYTICS_CLIENT_SECRET`.
  Entwicklung, Tests, Web, Screenshots, Forks und selbst gebaute Apps senden nichts und fragen auch nicht.

## Events

| Event | Eigenschaften | Wann |
| --- | --- | --- |
| `app_installed` | | Erster Start (noch nicht eingerichtet, noch nicht gefragt) |
| `app_opened` | `signed_in` | Start, oder zurück nach 5 Minuten |
| `screen_view` | `__path` (Route als Muster) | Jede Seite |
| `sign_in_started` | `screen` (register, sign_in) | Registrieren oder Anmelden getippt |
| `signed_up`, `signed_in` | | Login Seite erfolgreich zurück (nach dem Knopf, mit dem sie geöffnet wurde) |
| `demo_started` | | „Ohne Konto ansehen“ |
| `onboarding_step` | `step` (welcome, name, household, goal, store, ai, health, done) | Schritt gezeigt |
| `onboarding_completed` | `ai`, `health` (verbunden ja/nein) | Einrichtung abgeschlossen |
| `household_joined` | `source` (onboarding, settings) | Mit Code beigetreten |
| `household_invite_created` | | Einladungscode erzeugt (ohne Code) |
| `recipe_added` | `source` (manual, link, chefkoch, buddy) | Rezept neu im Buch |
| `recipe_cooked` | | Kochmodus fertig |
| `meal_planned` | `slot` | Gericht im Wochenplan (App oder Buddy) |
| `plan_to_list` | `items` (Anzahl) | Zutaten geplanter Gerichte auf die Liste |
| `list_item_added` | `source` (list, scan) | Sache auf der Liste, über Suche oder Barcode |
| `shopping_finished` | `items` (Anzahl) | „Einkauf abschließen“ |
| `food_logged` | `source` (produkt, rezept, mahlzeit, schaetzung), `slot` | Eintrag im Tagebuch |
| `buddy_message_sent` | | Frage an Buddy (ohne Inhalt) |

Jedes Event hat außerdem `release`, `country` (Einstellung am Gerät), System und Gerätemodell, im Demo-Modus `demo: true`.
Die IP-Adresse wird als `127.0.0.1` gesendet, damit OpenPanel keinen Ort ableitet.

## Einrichten

Einmal pro Repository (schon erledigt):

```sh
gh secret set ANALYTICS_CLIENT_SECRET -R MaxGierlachowski/bunny-basket   # Secret des Clients „App“, nie ins Repo
gh variable set ANALYTICS_URL -R MaxGierlachowski/bunny-basket --body https://analytics.hosting.home.mxgi.io/api
```

## Store Angaben

Bei jeder Änderung hier auch `store/apple/app-privacy.md`, `store/play/app-content.md` und die Konsolen nachziehen.

**App Store Connect, App-Datenschutz**, zusätzlich zu den bisherigen Angaben:

- Nutzungsdaten → Produktinteraktion: Zweck Analysen; nicht mit der Identität verknüpft; kein Tracking.
- Kennungen → Geräte-ID (zufällige Analyse-Kennung): Zweck Analysen; nicht mit der Identität verknüpft; kein Tracking.
- Bei „Tracking“ bleibt es bei Nein: keine Verknüpfung mit Daten anderer Firmen, keine Weitergabe, kein App Tracking
  Transparency Dialog nötig. Apple fragt nicht nach Opt-in; dass erst nach Zustimmung gesammelt wird, steht in der
  Datenschutzerklärung.

**Google Play, Datensicherheit**, zusätzlich zu den bisherigen Angaben:

- App-Aktivität → App-Interaktionen: erfasst, nicht geteilt, optional (Nutzer kann wählen), Zweck Analysen, nicht
  flüchtig verarbeitet.
- Geräte- oder andere IDs → zufällige Analyse-Kennung: erfasst, nicht geteilt, optional, Zweck Analysen.
- Verschlüsselt übertragen: ja. Löschung: Widerruf in Einstellungen → „Nutzungsdaten teilen“ löscht die Kennung in der
  App; die Daten sind nicht mit dem Konto verknüpft.
