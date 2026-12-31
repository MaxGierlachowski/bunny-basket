# App Store Connect: App-Datenschutz (veröffentlicht am 21.12.2026)

Grundlage: site/privacy.html. Keine Werbung, kein Tracking. Nutzungsdaten nur nach Zustimmung in der App, ab dem Build
mit Nutzungsdaten (`docs/analytics.md`).

| Datentyp | Zweck | Mit Identität verknüpft | Tracking |
|---|---|---|---|
| Name | App-Funktionalität | ja | nein |
| E-Mail-Adresse | App-Funktionalität | ja | nein |
| Gesundheit (Tagebuch: Kalorien, Makros, Ziel) | App-Funktionalität | ja | nein |
| Fotos und Videos (Foto-Schätzung über den eigenen KI-Schlüssel; Rezeptbilder, die ein verbundener KI-Agent über MCP setzt, gespeichert) | App-Funktionalität | ja | nein |
| Audio-Daten (Spracheingabe für Buddy) | App-Funktionalität | ja | nein |
| Sonstige Benutzerinhalte (Rezepte, Plan, Liste; ab dem Build mit Einstellungen im Konto auch App-Einstellungen; ab dem Build mit Buddy als Chat auch Buddys Verlauf) | App-Funktionalität | ja | nein |
| Kundensupport (Support-Chat und Feedback), ab dem Build mit Support-Chat | App-Funktionalität | ja | nein |
| Benutzer-ID (Konto) | App-Funktionalität | ja | nein |
| Produktinteraktion (Nutzungsdaten, nur mit Zustimmung), ab dem Build mit Nutzungsdaten | Analysen | nein | nein |
| Geräte-ID (zufällige Analyse-Kennung, nur mit Zustimmung), ab dem Build mit Nutzungsdaten | Analysen | nein | nein |

Die Nutzungsdaten gehen an das eigene OpenPanel (analytics.hosting.home.mxgi.io) unter einer Zufallsnummer, nicht
an Dritte und nicht verknüpft mit dem Konto. Ab dem Build mit Einstellungen im Konto speichert der Server die App-Einstellungen und, wenn die Person
einen hinterlegt, ihren KI-Schlüssel verschlüsselt mit dem Konto (`server/src/aiKeys.ts`). Der Schlüssel ist ein
Zugangsdatum zu einem Dienst der Person, kein eigener Datentyp in App Store Connect; er wird nicht geteilt, nicht
angezeigt und mit dem Konto gelöscht. Der Betreiber des Servers könnte ihn technisch entschlüsseln (so in site/privacy.html). Health Connect gibt es nur auf Android, die Werte bleiben auf dem Gerät. KI-Agenten (MCP, `docs/mcp.md`) verbindet die Person selbst; was der Agent liest, geht auf ihren Wunsch an dessen
Anbieter, das ist kein Tracking und kein neuer Datentyp. Ab dem Build mit Buddy als Chat speichert der Server Buddys
Verlauf mit dem Konto (nur für die Person, löschbar, mit dem Konto gelöscht); die letzten Nachrichten und eine
Zusammenfassung gehen mit dem eigenen Schlüssel an den gewählten KI-Anbieter, die Websuche läuft über diesen Anbieter.
Das ist App-Funktionalität auf Wunsch der Person, kein Tracking. Ändert sich, was die App erfasst,
hier und in App Store Connect (App-Datenschutz) nachziehen.
