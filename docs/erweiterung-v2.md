# Bunny Basket: Erweiterung nach Feedbackrunde 1

Stand 18.12.2026. Ergänzt [ux-konzept.md](ux-konzept.md). Wo sich beide widersprechen, gilt dieses Dokument.

## 1. Was neu dazukommt

| Thema | Kurz |
|---|---|
| Buddy | Hase als KI Agent mit Chat und Spracheingabe. Kennt jede Aktion der App als Tool, dazu Websuche. Antwortet mit Widgets zum Antippen. |
| Vorschläge überall | Die App denkt mit, auch ohne KI: nach dem Kochen loggen, vergessene Mahlzeiten nachtragen, was als Nächstes kochen. |
| Mahlzeiten | Neben Produkt und Rezept: feste Zusammenstellung pro Portion, z. B. Frühstücksburrito. |
| Gesundheitsdaten | Apple Health und Google Health Connect, lesen und schreiben. |
| Hasen Momente | Kleine, leise Hasen Animationen bei Erfolgen. Kunst aus Bunny Sip. |
| Konto | Registrieren, Anmelden, Passwort vergessen, Partner einladen. |
| Backend | Logik und Agent laufen auf dem Server, die App bleibt schlank. |
| Vollständiges Design | Jeder Screen und jedes Sheet in Hell und Dunkel. |

## 2. Buddy, der KI Agent

### 2.1 Wo er lebt
* Kein fünfter Tab. Der Hase sitzt links in der Schnellleiste (Hase · Hinzufügen · Scan). Antippen öffnet den Buddy Chat als großes Sheet, langes Drücken startet direkt die Spracheingabe.
* Ohne KI Schlüssel zeigt der Hase ein kleines Sheet: was Buddy kann, Button "KI verbinden". Die App funktioniert vollständig ohne ihn.
* In jedem Bereich gibt es kontextbezogene Einstiege: "Buddy, plan mir die Woche" im Plan, "Was koche ich heute?" auf Heute, "Rezept für Reste finden" in Rezepte.

### 2.2 Chat
* Nachrichtenverlauf mit Sprechblasen, Buddy mit Hasen Avatar (Stimmung wechselt: denkt nach, freut sich).
* Eingabe: Textfeld, Mikrofon (gedrückt halten oder antippen, Live Wellenform, Transkript erscheint im Feld), Kamera für Fotos.
* Vorschlagschips über dem Eingabefeld, abhängig von Tageszeit und Zustand (z. B. "Woche planen", "Was ist im Vorrat?", "Mittag nachtragen").
* Tool Aufrufe sind sichtbar als kleine Statuszeile ("Sucht Rezepte im Web", "Schaut in euren Plan").

### 2.3 Widgets im Chat
Buddy antwortet nicht nur mit Text, sondern mit Karten, die direkt handeln:

| Widget | Inhalt | Aktion |
|---|---|---|
| Rezeptauswahl | 3 Rezeptkarten mit Bild, Zeit, kcal | Eine wählen → Sheet "Wann?" → eingeplant, Zutaten auf die Liste |
| Wochenvorschlag | 7 Tage Mini Plan | Übernehmen, einzelne Tage tauschen |
| Bestätigung | Was Buddy gleich tut, Liste der Änderungen | Ausführen oder Abbrechen |
| Listen Update | Neue Artikel mit Kategorien | Rückgängig |
| Log Vorschlag | Mahlzeit mit kcal und Makros | Loggen, Portion ändern |
| Nährwertkarte | Tagesstand, Rest kcal | Tagesübersicht öffnen |

Regel: Alles, was Daten ändert, braucht einen Tipp der Nutzerin oder des Nutzers (Bestätigen Widget). Lesen und Suchen darf Buddy ohne Rückfrage. Jede Änderung ist im Chat rückgängig zu machen.

### 2.4 Tools des Agenten (serverseitig)
Rezepte suchen (eigene, Online Datenbanken, Websuche), Rezept importieren und anlegen, Plan lesen und ändern, Einkaufsliste lesen und ändern, Mahlzeit loggen, Produkt suchen (Datenbank, Barcode), Foto schätzen, Vorrat und Prep Boxen lesen, Tagesziele lesen, Gesundheitsdaten lesen (nur mit Freigabe), Erinnerung setzen.

### 2.5 Schlüssel und Anbieter
* Nutzer hinterlegt einen eigenen Schlüssel (OpenAI, Anthropic oder Gemini) in Einstellungen → KI Helfer. Schlüssel liegt verschlüsselt im Backend, nie im Klartext in der App.
* Kosten Hinweis und Tageslimit einstellbar. Datenschutz Hinweis, welche Daten an den Anbieter gehen.

## 3. Vorschläge überall (auch ohne KI)

| Auslöser | Vorschlag | Wo |
|---|---|---|
| Kochmodus beendet (geplant oder spontan) | "Wie viele Portionen habt ihr gegessen?" Für mich, für beide, Rest als Box | Sheet am Ende des Kochmodus |
| Geplante Mahlzeit vorbei, nicht geloggt | "Mittag nachtragen? Linsencurry, 620 kcal" | Karte oben auf Heute, Mitteilung um 14:30 |
| Rezept heute gekocht, aber nicht geplant | "Als heutiges Abendessen eintragen?" | Heute |
| Plan für morgen leer | 3 Ideen aus Favoriten und Vorrat | Plan, Heute abends |
| Boxen im Gefrierfach seit 6 Wochen | "Chili Box einplanen?" | Plan, Heute |
| Liste enthält Zutaten für geplante Rezepte nicht | "2 Zutaten fehlen für Donnerstag" | Liste |
| Artikel oft gekauft, nicht auf der Liste | "Hafermilch wieder drauf?" | Liste |
| Gewohnheit erkannt (jeden Morgen gleiches Frühstück) | "Frühstücksburrito als Mahlzeit speichern?" | nach dem Loggen |

Ohne KI kommen die Vorschläge aus Regeln im Backend. Mit KI formuliert Buddy sie persönlicher und kann sie begründen.

## 4. Mahlzeiten

* Neuer Objekttyp neben Produkt und Rezept: **Mahlzeit** = Name, Bild, Liste von Zutaten (Produkt oder generisch) mit Menge für eine Portion. Keine Schritte, keine Zeiten.
* Anlegen: aus dem Log Sheet ("Als Mahlzeit speichern" nach mehreren geloggten Zutaten), aus Buddy, oder in Rezepte → Neu → Mahlzeit.
* Loggen mit einem Tipp, Portion 0,5 bis 3. Einzelne Zutaten lassen sich beim Loggen weglassen oder ändern (z. B. ohne Käse).
* Im Rezeptbuch eigener Filter "Mahlzeiten", im Log Sheet ein Abschnitt "Eure Mahlzeiten" ganz oben.
* Auf die Liste: alle Zutaten einer Mahlzeit mal Anzahl.

Loggen kann man damit: einzelne Produkte (Suche, Barcode, Foto), Mahlzeiten, Rezepte (Portion), Prep Boxen, Schnelleintrag (nur kcal).

## 5. Apple Health und Health Connect

* Einrichtung im Onboarding (überspringbar) und in Einstellungen → Gesundheit.
* **Schreiben**: Energie aus Nahrung, Makros, Ballaststoffe, Zucker, Mahlzeitentyp. Kein Wasser und keine Getränke: dafür gibt es Bunny Sip.
* **Lesen**: Gewicht, Größe, aktive Energie und Schritte (passt das Tagesziel optional an), Workouts.
* Status in Einstellungen: verbunden, zuletzt synchronisiert, welche Daten. Pro Datentyp an und aus.
* Auf Heute: kleine Zeile "+320 kcal Bewegung" unter dem Ring, wenn Anpassung aktiv ist.
* Sync läuft auf dem Gerät (HealthKit und Health Connect sind lokale APIs) und spiegelt ins Backend.

## 6. Hasen Momente

Leise, kurz, nie blockierend. Respektiert "Bewegung reduzieren".

| Moment | Was passiert |
|---|---|
| Mahlzeit geloggt | Hase hüpft kurz in die Snackbar, Herzchen |
| Tagesziel getroffen | Hase "celebrating" im Ring, ein paar Konfetti Karotten |
| Kochmodus aktiv | Kleiner Hase mit Kochmütze unten am Rand, rührt mit |
| Fertig gekocht | Hase mit Löffel, "Guten Appetit", direkt der Log Vorschlag |
| Einkauf fertig | Hase trägt den vollen Korb |
| Leere Zustände | Hase "sleepy" oder winkt |
| Buddy denkt nach | Hase Avatar blinzelt, Ohren wackeln |

Kunst: Bunny Sip Hasen (Fell snow, caramel, cloud, cocoa; Stimmung happy, blink, celebrating, sleepy). Max und Diana bekommen je eine Fellfarbe als Avatar. Fehlende Posen (Kochmütze, Löffel, Korb) werden im gleichen Stil generiert.

## 7. Konto und Zugang

Willkommen → Registrieren (Mit Apple, Mit Google, E Mail) → E Mail bestätigen → Onboarding. Dazu Anmelden, Passwort vergessen, Haushalt einladen (Link oder Code), Einladung annehmen. Konto löschen und Daten exportieren in Einstellungen.

## 8. Backend

```
App (iOS / Android, schlank)
  └ API Gateway (Auth, Rate Limit)
      ├ Konto und Haushalt
      ├ Rezepte (eigene, Import Parser, Online Quellen)
      ├ Plan und Liste (Sync in Echtzeit zwischen Max und Diana)
      ├ Nährwerte (Produktdatenbank, Barcode, Berechnung aus Rezepten)
      ├ Vorschlags Engine (Regeln, Zeitpläne, Mitteilungen)
      ├ Agent Dienst (Buddy: Tool Registry = dieselben Endpunkte wie die App, LLM mit Nutzerschlüssel, Websuche)
      └ Dateien (Fotos, Rezeptbilder)
```

* Jede Aktion der App ist ein Endpunkt. Der Agent nutzt genau diese Endpunkte als Tools, so bleibt alles an einer Stelle.
* Offline: Liste und Heute funktionieren offline, Abgleich beim nächsten Netz.
* Health Sync auf dem Gerät, Ergebnisse ins Backend.

## 9. Neue und ergänzte Screens

Konto: Willkommen, Registrieren, Anmelden, Passwort vergessen, E Mail bestätigen, Haushalt einladen.
Buddy: Chat leer, Chat mit Rezeptauswahl, Spracheingabe aktiv, Bestätigen Widget, Buddy ohne Schlüssel.
Loggen: Log Sheet mit Mahlzeiten, Mahlzeit anlegen, Mahlzeit loggen (Zutaten anpassen), Nach dem Kochen loggen, Nachtragen Karte auf Heute.
Gesundheit: Onboarding Schritt, Einstellungen Gesundheit.
Sheets: Wann einplanen, Portionen wählen, Artikel bearbeiten, Rezept teilen, Filter, Ziel ändern, Produkt Detail, Aktionsmenüs.
Alles in Hell und Dunkel.

## 10. Offene Fragen
* Name für den Buddy: einfach "Buddy" oder ein Hasenname (z. B. Möhrchen)?
* Darf Buddy eigenständig Mitteilungen schicken, oder nur antworten?
