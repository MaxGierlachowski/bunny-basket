# App Store Connect: App-Datenschutz (veröffentlicht am 21.12.2026)

Grundlage: site/privacy.html. Keine Werbung, kein Tracking. Nutzungsdaten nur nach Zustimmung in der App, ab dem Build
mit Nutzungsdaten (`docs/analytics.md`).

| Datentyp | Zweck | Mit Identität verknüpft | Tracking |
|---|---|---|---|
| Name | App-Funktionalität | ja | nein |
| E-Mail-Adresse | App-Funktionalität | ja | nein |
| Gesundheit (Tagebuch: Kalorien, Makros, Ziel) | App-Funktionalität | ja | nein |
| Fotos und Videos (Foto-Schätzung über den eigenen KI-Schlüssel) | App-Funktionalität | ja | nein |
| Audio-Daten (Spracheingabe für Buddy) | App-Funktionalität | ja | nein |
| Sonstige Benutzerinhalte (Rezepte, Plan, Liste) | App-Funktionalität | ja | nein |
| Kundensupport (Support-Chat und Feedback), ab dem Build mit Support-Chat | App-Funktionalität | ja | nein |
| Benutzer-ID (Konto) | App-Funktionalität | ja | nein |
| Produktinteraktion (Nutzungsdaten, nur mit Zustimmung), ab dem Build mit Nutzungsdaten | Analysen | nein | nein |
| Geräte-ID (zufällige Analyse-Kennung, nur mit Zustimmung), ab dem Build mit Nutzungsdaten | Analysen | nein | nein |

Die Nutzungsdaten gehen an das eigene OpenPanel (analytics.hosting.home.mxgi.io) unter einer Zufallsnummer, nicht
an Dritte und nicht verknüpft mit dem Konto. Health Connect gibt es nur auf Android, die Werte bleiben auf dem Gerät. Ändert sich, was die App erfasst,
hier und in App Store Connect (App-Datenschutz) nachziehen.
