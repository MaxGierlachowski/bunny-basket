# Bunny Basket: UX Konzept

Stand: 18.12.2026. Zielgruppe: ein Haushalt mit zwei Personen (Max und Diana). Plattform: iPhone zuerst, iOS 26 mit Liquid Glass.

Grundlagen:
* Recherche Synthese `/mnt/project-files/research/best-practices.md` (Kürzel wie E3, R8, K7, P3 verweisen auf die Best Practices dort).
* Wünsche des Paares (haben Vorrang): Einkaufsliste wie Bring!, Produktdatenbank mit Barcode Scanner, Kalorien direkt aus Rezepten, optionales LLM mit eigenem Token, einfacher Wochenplan, Meal Prep als Rezeptkategorie.
* Apple Human Interface Guidelines, gelesen am 18.12.2026 über die Markdown Fassungen der Seiten Tab bars, Sheets, Onboarding und Charts. Die Seite Navigation wurde nicht abgerufen; die Aussagen dazu stammen aus Fachwissen. Wichtigste Leitsätze daraus:
  * Tab Bar dient der Navigation, nicht für Aktionen. Aktionen gehören in Toolbars. Tabs nie ausblenden oder deaktivieren, leere Bereiche erklären. Einwortige Labels, SF Symbols (gefüllt). Badges nur für Kritisches.
  * iOS 26: Tab Bar schwebt auf Liquid Glass; ein Zubehör (Bottom Accessory, wie der MiniPlayer in Musik) kann über der Tab Bar sitzen und beim Scrollen inline schrumpfen.
  * Sheets für abgegrenzte Aufgaben, nur ein Sheet gleichzeitig, mittlere und große Detents mit Grabber, Wischen zum Schließen (bei ungespeicherten Änderungen nachfragen), Abbrechen links, Fertig rechts. Für Kamera und längere Abläufe Vollbild statt Sheet.
  * Onboarding kurz, optional, interaktiv; Einstellungen aufschieben und vernünftige Standards setzen; Berechtigungen erst beim ersten Gebrauch erfragen; kein Kauf oder Bewertungsdialog vor dem ersten Erleben.
  * Charts: Kernaussage als Text zusammenfassen, nie nur über Farbe unterscheiden, Segmente trennen, voll zugänglich mit VoiceOver.


## 1. Produktprinzipien

1. **Ein Kreislauf statt fünf Apps.** Rezept, Plan, Liste, Einkauf und Logging sind eine durchgehende Kette. Jedes Objekt kennt seine Nachbarn: Ein Listeneintrag weiß, für welches Rezept er gebraucht wird, ein Logeintrag weiß, aus welchem Planeintrag er stammt. Jeder Bildschirm bietet den nächsten logischen Schritt als primäre Aktion an.
2. **Zwei Taps für die Kernaktionen.** Artikel auf die Liste, Rezept einplanen, Mahlzeit loggen: jeweils höchstens zwei bis drei Taps. Wer eine Funktion ergänzt, die das verletzt, muss sie streichen oder hinter "Mehr" legen.
3. **Bewusst einfach.** Feste Slots, feste Woche, sinnvolle Standards. Lieber ein guter Standard als drei Schalter. Kein Planungsgenerator, keine Regeln, keine Ampeln. Konfiguration lebt gesammelt in den Einstellungen, nie im Hauptweg.
4. **Gemeinsam, aber mit eigenem Teller.** Rezepte, Plan, Liste und Prep Vorrat gehören dem Haushalt und synchronisieren live. Kalorienziel und Tagebuch gehören der Person und bleiben privat. Ein gemeinsam gekochtes Gericht wird pro Person mit eigener Portion geloggt.
5. **Ehrliche Zahlen.** Datenbankwerte, Rezeptberechnungen und LLM Schätzungen sind sichtbar unterschieden ("Schätzung" Badge, Quelle sichtbar). Alles bleibt editierbar. KI ist ein Zusatzweg, nie Pflicht, und ohne Token unsichtbar.
6. **Verzeihend und verlässlich.** Undo nach jedem Abhaken, Löschen und Loggen. Offline zuerst: Liste, Rezepte, Plan und Tagebuch funktionieren im Funkloch des Supermarkts. Bedienelemente bleiben an ihrem Platz.
7. **Ruhig und freundlich.** Keine Werbung, keine Paywall vor dem Erleben, keine Motivationsgrafiken, keine Push Flut. Die App ist ein Werkzeug mit Wärme, nicht ein Coach mit Druck.


## 2. Informationsarchitektur

### 2.1 Tab Bar: vier Tabs

| Tab | SF Symbol | Inhalt | Warum eigener Tab |
|---|---|---|---|
| **Heute** | `sun.max.fill` | Heutige Mahlzeiten aus dem Plan, Kalorienring der aktiven Person, Prep Hinweise, Einkaufsstatus | Täglicher Einstieg. Hier wird geloggt und gekocht. Der Kalorien Tracker lebt hier, weil Logging tagesbezogen ist. |
| **Plan** | `calendar` | Wochenplan mit sieben Tagen und Slots | Wöchentliches Ritual (Planungsabend), eigene mentale Ebene. |
| **Rezepte** | `book.fill` | Eigenes Rezeptbuch, Sammlungen, Kategorie Prep, Online Suche, Import | Bibliothek, wächst über Zeit, wird aus Plan und Heute angesprungen. |
| **Liste** | `cart.fill` | Einkaufsliste nach Laufweg, Katalog, Zuletzt verwendet | Wird im Laden mit einer Hand benutzt und muss sofort erreichbar sein. |

Begründung für vier statt fünf:
* Kalorien ist kein eigener Tab. Ein separater Tracker Tab würde die Verschmelzung brechen (Plan dort, Logging hier). Die Tagesübersicht Kalorien ist eine Detailseite unter Heute, erreichbar per Tipp auf den Ring.
* Meal Prep ist kein Tab (Nutzerwunsch), sondern Kategorie in Rezepte plus Vorratskarte in Heute.
* Einstellungen und Haushalt liegen hinter dem Profilbild oben rechts in Heute (Navigation Bar), nicht in der Tab Bar.
* Kein globaler Suchtab (iOS 26 erlaubt einen am Ende der Tab Bar): Die Suche ist jeweils kontextbezogen (Liste sucht Katalog, Rezepte sucht Rezepte). Das ist Absicht, damit "Milch" nicht zwischen Rezept, Produkt und Listenartikel mehrdeutig wird.
* Badge nur auf Liste, und nur wenn der Partner während eines aktiven Einkaufs etwas hinzufügt (kritisch im Sinne der HIG).

### 2.2 Globale Aktion: die Schnellleiste

Die HIG verbietet Aktionen in der Tab Bar. Deshalb kein "Plus Tab" in der Mitte. Stattdessen nutzt Bunny Basket das **Tab Bar Zubehör (Bottom Accessory)** als globale Schnellleiste, die auf allen vier Tabs über der Tab Bar schwebt und beim Scrollen inline schrumpft:

* Linke Hälfte: **"+ Hinzufügen"** öffnet das Schnell Sheet (mittlerer Detent).
* Rechte Hälfte: **Scan Symbol** (`barcode.viewfinder`) öffnet direkt den Scanner im Vollbild.

Das Schnell Sheet ist kontextsensitiv, die Reihenfolge der Einträge hängt vom aktiven Tab ab (der passende Eintrag steht oben und ist vorausgewählt):
* Mahlzeit loggen (Suche in Rezepten, Prep Vorrat, Produkten, Verlauf)
* Auf die Liste (Katalogsuche)
* Rezept einplanen
* Rezept anlegen oder importieren (Link einfügen, Foto einer Kochbuchseite mit LLM)
* Foto schätzen (nur sichtbar mit LLM Token)

Der Scanner fragt nach dem Scan, wohin das Produkt soll: **Loggen** (Standard aus Heute), **Auf die Liste** (Standard aus Liste), **Als Zutat** (nur wenn aus Rezepteditor geöffnet).

Kontextzustand der Schnellleiste: Während eines aktiven Einkaufs (mindestens ein Haken in den letzten 30 Minuten) zeigt das Zubehör stattdessen "Einkauf läuft: 12 von 20" mit Fortschritt, analog zum MiniPlayer. Tipp springt in die Liste.

Weitere globale Einstiege:
* Teilen Erweiterung von iOS: Links aus Safari, Instagram, TikTok, YouTube, Chefkoch an Bunny Basket teilen, landet im Import Korrekturscreen.
* Home Screen Schnellaktionen (lange drücken auf App Icon): Scannen, Auf die Liste, Heute loggen.
* Widget (später): Liste und heutige Mahlzeiten.

### 2.3 Was lebt wo

* **Heute**
  * Profilwechsel Max oder Diana (Avatar oben, für schnelles Loggen für den Partner nur mit dessen Freigabe, sonst nur eigene Person)
  * Kalorienring der aktiven Person, Tipp öffnet Tagesübersicht Kalorien (Push)
  * Karten für Frühstück, Mittag, Abend, Snack aus dem Plan mit "Gegessen" und "Kochen"
  * Prep Vorratskarte ("Noch 3 Boxen Chili, bis Do essen")
  * Einkaufskarte, wenn die Liste für geplante Gerichte offen ist
  * Profilbild oben rechts: Einstellungen, Haushalt, Ziele, LLM
* **Plan**
  * Woche mit sieben Tageskarten, Slots Mittag und Abend (Frühstück und Snack einblendbar)
  * Toolbar: "Woche auf die Liste", "Letzte Woche wiederholen" (Menü)
  * Merkliste "Bald kochen" als Leiste oben (Sollte)
* **Rezepte**
  * Segmented Control: Meine, Prep, Entdecken
  * Suche, Sammlungen, Sortierung
  * Rezeptdetail (Push), Kochmodus (Vollbild), Import Korrekturscreen (Sheet groß)
* **Liste**
  * Eingabefeld oben, darunter Liste nach Abteilungen im Laufweg
  * Zuletzt verwendet am Ende, Katalog als Sheet bzw. aufgeklappte Suche
  * Toolbar: Laden wählen (Reihenfolge), Teilen als Text, Mehr
* **Einstellungen** (aus Heute): Haushalt, Personen und Ziele, Supermärkte und Reihenfolge, Katalog und eigene Kategorien, Basisvorrat, LLM, Apple Health, Export, Darstellung.


## 3. Datenmodell in Klartext

### 3.1 Objekte

**Haushalt**
* Name, Mitglieder (Personen), Einladungslink oder QR Code.
* Besitzt alles Gemeinsame: Rezepte, Sammlungen, Plan, Liste, Prep Chargen, Katalogergänzungen, Supermarkt Reihenfolgen, Basisvorrat.
* Optional: LLM Token liegt pro Gerät im Schlüsselbund, nicht im Haushalt (jeder entscheidet selbst; Hinweis in den Einstellungen).

**Person**
* Name, Avatar Farbe, Kalorienziel (optional), Makroziele (optional, abgeleitet), Standard Portionsfaktor (z. B. Max 1,25, Diana 1,0), Apple Health Freigabe.
* Besitzt privat: Logeinträge, Gewicht (optional).

**Rezept**
* Titel, Foto, Quelle (URL, Buch, eigene), Originallink, Portionen (Basis), Zeit, Schritte, Notizen, Tags, Sammlungen.
* Zutaten (Liste von Zutat).
* Nährwerte pro Portion: berechnet aus Zutaten, mit Abdeckungsgrad ("9 von 10 Zutaten erkannt") und Quelle (Datenbank, manuell, Schätzung).
* Kategorie Prep (Schalter). Wenn an, zusätzlich: Standard Chargengröße, Gramm pro Box, Kühlschrank Haltbarkeit in Tagen, einfrierbar ja oder nein, Gefrier Haltbarkeit in Wochen, Auftau und Aufwärmhinweis, optional Schrittgruppen "Vorbereiten" und "Fertigstellen".

**Zutat** (gehört zu genau einem Rezept)
* Originaltext ("2 kleine Zwiebeln, gewürfelt"), Menge, Einheit, Name, Zusatz.
* Verknüpfung zu **Katalogitem** (für Liste und Abteilung), optional zu **Produkt** (für präzise Nährwerte, z. B. gescanntes Produkt).
* Flag "Basisvorrat" (Salz, Pfeffer, Öl: in der Listenvorschau vorab abgewählt).

**Katalogitem**
* Name, Synonyme ("Paprikaschote", "Paprika rot"), Icon, Supermarkt Kategorie (Abteilung), Standard Einheit, Umrechnung (z. B. 1 Zwiebel ca. 80 g), optional generische Nährwerte pro 100 g.
* Herkunft: vordefinierter Katalog (ca. 400 Artikel deutsch) oder vom Haushalt angelegt (eigenes Icon oder Foto).
* Gelernte Abteilung pro Haushalt überschreibt Standard (E4).

**Supermarkt Kategorie (Abteilung)**
* Name, Icon, Position im Laufweg pro Laden. Standardreihenfolge Eingang bis Kasse: Obst und Gemüse, Brot und Backwaren, Kühlregal Milch und Käse, Eier, Fleisch und Fisch, Wurst und Aufschnitt, Frühstück und Aufstriche, Nudeln Reis Getreide, Konserven und Saucen, Backen und Gewürze, Öl und Essig, Süßes und Snacks, Getränke, Tiefkühl, Drogerie und Haushalt, Sonstiges.

**Laden**
* Name (z. B. "Billa Ecke", "Hofer"), Reihenfolge der Abteilungen. Ein Laden ist Standard. Mehr als einen braucht niemand anzulegen.

**Produkt** (aus Datenbank)
* Barcode (EAN), Name, Marke, Nährwerte pro 100 g oder ml, Portionsgröße, Quelle (Open Food Facts, eigene Korrektur, LLM Schätzung), Verlässlichkeit (verifiziert, Community, geschätzt), Zuordnung zu Katalogitem (z. B. "Skyr Natur von Arla" gehört zu "Skyr").
* Lokaler Cache der zuletzt genutzten Produkte für Offline Scans.

**Listeneintrag**
* Verweis auf Katalogitem (oder Freitext), Menge und Einheit (zusammengeführt), Notiz (Marke, "Bio"), Status (offen, im Wagen, erledigt), hinzugefügt von Person, Zeitstempel.
* Herkunft: manuell, aus Rezept, aus Planeintrag, aus Prep Charge, aus Scan. Mehrere Herkünfte möglich ("für Linsencurry, Chili"). So kann die App bei Planänderungen die betroffenen Einträge finden.

**Planeintrag**
* Datum, Slot (Frühstück, Mittag, Abend, Snack).
* Inhalt: entweder Rezept (mit Portionen gesamt, Standard = Anzahl Personen mal Portionsfaktor), Prep Portion aus Charge, Rest eines anderen Planeintrags, oder Freitext ("Essen bei Oma").
* Für wen: beide (Standard) oder eine Person.
* Status: geplant, gekocht, gegessen (pro Person).
* Optional "Doppelt kochen": erzeugt Rest Eintrag am Folgetag Mittag.

**Logeintrag** (privat, gehört einer Person)
* Datum, Uhrzeit, Mahlzeit (Frühstück, Mittag, Abend, Snack).
* Quelle: Rezeptportion, Prep Portion, Produkt (Gramm oder Portion), schnelle Kalorien, LLM Schätzung (mit Foto oder Beschreibung).
* Menge (Portionen, Bruchteile oder Gramm), Kalorien, Eiweiß, Kohlenhydrate, Fett (eingefroren zum Logzeitpunkt, damit spätere Rezeptänderungen die Vergangenheit nicht verändern).
* Verweis auf Planeintrag, falls aus dem Plan geloggt.
* Flag Schätzung.

**Prep Charge**
* Verweis auf Prep Rezept, Kochdatum, Anzahl Portionen gesamt, davon Kühlschrank und Gefrierfach, Haltbar bis (berechnet aus Rezept), Nährwerte pro Portion (aus Rezept, skaliert auf Gramm pro Box).
* Portionen sind zählbar: jede Einplanung reserviert eine, jedes Loggen verbraucht eine. Rest wird in Heute angezeigt.

### 3.2 Wie sich alles verbindet

* **Haushalt** hat zwei **Personen**. Jede Person hat ihre privaten **Logeinträge**.
* **Haushalt** besitzt die **Rezepte**. Jedes Rezept hat **Zutaten**. Jede Zutat zeigt auf ein **Katalogitem** (und optional ein **Produkt** mit Barcode und Nährwerten). Jedes Katalogitem gehört zu einer **Abteilung**, deren Position der **Laden** festlegt.
* **Planeinträge** (Tag plus Slot) zeigen auf ein Rezept, eine Prep Portion, einen Rest oder Freitext. Aus Planeinträgen entstehen **Listeneinträge** (Herkunft wird gemerkt) und beim Essen **Logeinträge**.
* Ein Prep Rezept erzeugt nach dem Kochen eine **Prep Charge** mit zählbaren Portionen. Jede Portion kann in einen Planeintrag wandern oder direkt zu einem Logeintrag werden.
* Die **Liste** besteht aus Listeneinträgen, die über ihr Katalogitem in der richtigen Abteilung landen.

Kernregeln:
* Zutat zu Katalogitem ist die Brücke zwischen Rezept und Liste. Das Mapping passiert beim Speichern eines Rezepts (Wörterbuch plus Synonyme, mit LLM genauer) und ist im Rezepteditor sichtbar und korrigierbar.
* Zutat zu Produkt oder Katalogitem mit Nährwerten ist die Brücke zwischen Rezept und Kalorien.
* Planeintrag ist die Brücke zwischen Rezept, Liste und Tagebuch.
* Prep Charge ist ein kleiner Vorrat, der sich wie ein Rezept einplanen und loggen lässt.
* Zusammenführen auf der Liste: gleiche Katalogitems werden addiert, Einheiten normalisiert (g und kg, ml und l, Stück), unvereinbare Einheiten bleiben als zwei Mengen in einer Zeile ("500 g + 1 Bund").


## 4. Verschmelzungs Flows

Notation: **fett** = Tipp, *kursiv* = Systemreaktion.

### (a) Rezept finden und für Mittwoch Mittag einplanen

Weg 1, aus dem Plan (häufigster Weg am Planungsabend):
1. Tab Plan, Woche ist sichtbar. Mittwoch hat einen leeren Slot "Mittag".
2. **Leeren Slot Mittag antippen.**
3. *Sheet "Mittwoch Mittag" öffnet im mittleren Detent.* Oben Suchfeld, darunter Reiter Meine, Prep Vorrat, Entdecken. Zuerst Vorschläge: Bald kochen, zuletzt gekocht, Favoriten.
4. Tippen "Linsen", Treffer aus dem eigenen Rezeptbuch zuerst, darunter Online Treffer (Entdecken).
5. **Rezeptkarte antippen.** *Slot wird gefüllt, Sheet schließt, Portionen = 2 Personen mit Portionsfaktoren.* Snackbar "Linsencurry für Mi Mittag geplant. Rückgängig".
6. Optional: Snackbar Aktion "Zutaten auf die Liste".

Weg 2, aus dem Rezept:
1. Rezepte, Rezeptdetail Linsencurry.
2. **"Einplanen"** (primärer Knopf unten).
3. *Kompaktes Sheet: horizontale Tagesleiste (Mo bis So dieser Woche, nächste Woche per Wisch) und darunter vier Slot Knöpfe.* Belegte Slots zeigen das bestehende Gericht klein.
4. **Mi antippen, Mittag antippen.** *Fertig, Sheet schließt, Snackbar.* Drei Taps.

Weg 3, Online Rezept oder neu angelegt: In Entdecken oder nach dem Anlegen erscheint derselbe Knopf "Einplanen". Ein Online Treffer wird dabei automatisch ins Rezeptbuch übernommen (mit Originallink), damit der Plan nie auf externe Seiten verweist.

Umplanen: Im Plan Slot gedrückt halten und auf anderen Slot ziehen; alternativ Kontextmenü "Verschieben", "Tauschen", "Entfernen".

### (b) Woche auf die Einkaufsliste übernehmen

1. Tab Plan, Toolbar **"Auf die Liste"** (Symbol `cart.badge.plus`).
2. *Sheet "Zutaten übernehmen" im großen Detent.* Oben Zeitraum als Segmented Control: **Diese Woche ab heute** (Standard) oder Nächste Woche. Darunter Chips der enthaltenen Gerichte, jeweils abwählbar ("Linsencurry", "Chili x8 Prep", "Pasta").
3. Darunter die Vorschau, bereits zusammengeführt und nach Abteilung im Laufweg gruppiert:
   * "Zwiebeln, 4 Stück" mit Untertitel "Linsencurry, Chili"
   * "Rote Linsen, 500 g"
   * "Hackfleisch, 1 kg" (Chili, 8 Portionen)
   * Abgewählt und grau: "Salz", "Olivenöl" (Basisvorrat), Untertitel "Meist vorrätig"
   * Bereits auf der Liste: "Milch" erscheint mit Hinweis "steht schon drauf, Menge wird erhöht"
4. Jede Zeile hat einen Haken zum Abwählen; Tipp auf die Menge öffnet einen Stepper. Zusammenführung ist rückverfolgbar (Tipp auf Untertitel zeigt Einzelmengen pro Rezept).
5. **"14 Artikel hinzufügen"** (primärer Knopf unten, fixiert).
6. *Sheet schließt, Liste erhält Einträge mit Herkunft.* Snackbar "14 Artikel auf der Liste. Rückgängig". Push an den Partner (gebündelt): "Max hat 14 Artikel für die Woche hinzugefügt".

Einzelnes Rezept: Im Rezeptdetail **"Auf die Liste"**, dieselbe Vorschau in kleiner Form, Portionen oben anpassbar.

Planänderung: Wird ein Gericht entfernt oder getauscht, dessen Zutaten noch offen auf der Liste stehen, fragt eine Snackbar "3 Zutaten für Pasta von der Liste nehmen?" mit **Entfernen** und **Behalten**.

### (c) Einkaufen im Laden

1. Tab Liste. Oben der gewählte Laden ("Billa Ecke", Menü zum Wechseln). Liste ist nach Abteilungen im Laufweg sortiert, Abteilungen als kompakte Überschriften mit Icon.
2. Darstellung umschaltbar: **Kacheln** (Bring! Stil, Standard) oder **Zeilen** (kompakt mit Menge und Herkunft). Die Wahl wird gemerkt.
3. **Kachel antippen** = in den Wagen. *Kachel wird blass, rutscht nach 2 Sekunden in die Leiste "Im Wagen" am Ende der Abteilung, haptisches Feedback, Undo Snackbar.* Versehentliche Taps lassen sich durch erneutes Antippen umkehren.
4. Lange drücken auf Kachel: Menge, Notiz, Abteilung ändern (gelernt für den Haushalt), Löschen.
5. Partner fügt währenddessen "Kaffee" hinzu: *Kachel erscheint live an der richtigen Stelle mit kurzem Glanz und Avatarpunkt*, Badge am Tab Liste, falls man woanders ist.
6. Schnellleiste zeigt "Einkauf läuft: 12 von 20".
7. Letzter Artikel abgehakt: *Sheet im mittleren Detent "Einkauf erledigt".* Inhalt: Zusammenfassung, Push an den Partner, und die nächsten geplanten Gerichte mit "Kochmodus" (Verschmelzung 10). Erledigte Artikel wandern in "Zuletzt verwendet".
8. Offline: Alles funktioniert, kleines Wolkensymbol mit "Wird synchronisiert, sobald Netz da ist" im Kopf der Liste.

### (d) Geplante Mahlzeit mit einem Tipp als gegessen loggen

1. Tab Heute. Karte "Mittag: Linsencurry" mit Foto, Kalorien pro Portion für die aktive Person ("620 kcal, deine Portion 1,0").
2. **"Gegessen"** (Knopf auf der Karte).
3. *Logeintrag für die aktive Person mit Portion = Portionsfaktor, Werte aus dem Rezept. Ring animiert, Karte zeigt Haken.* Snackbar "620 kcal geloggt. Rückgängig. Portion ändern".
4. Optional **"Portion ändern"**: kleines Sheet mit Stepper (0,5 Schritte) oder Gramm, Live Vorschau der Kalorien.
5. Partner: Auf der Karte steht "Diana: noch nicht geloggt". Diana bekommt keinen Push; wenn sie Heute öffnet, sieht sie dieselbe Karte mit ihrem Knopf "Gegessen". Für den Partner loggen ist absichtlich nicht möglich (Privatsphäre), es sei denn beide aktivieren in den Einstellungen "Füreinander loggen erlauben"; dann gibt es auf der Karte "Für beide loggen".
6. Ungeplant gegessen: Schnellleiste **"+ Hinzufügen"**, "Mahlzeit loggen", Suche über Rezepte, Prep Vorrat, Produkte und Verlauf in einem Feld.

### (e) Barcode scannen und loggen

1. Schnellleiste **Scan Symbol** (oder in Log Sheet "Scannen").
2. *Vollbild Kamera mit Sucherrahmen, Taschenlampe, Schließen oben links.* Kamera Berechtigung wird beim allerersten Öffnen mit kurzer Begründung erfragt.
3. *Barcode erkannt (haptisch), Kamera friert ein, Produktkarte gleitet von unten (mittlerer Detent):* Name, Marke, Bild, Quelle "Open Food Facts", Verlässlichkeit.
4. Menge: Vorschläge als Chips (1 Portion 30 g, 100 g, ganze Packung 250 g) plus Gramm Feld. Mahlzeit vorbelegt nach Uhrzeit.
5. Ziel als Segmented Control: **Loggen** (Standard aus Heute) oder **Auf die Liste** (Standard aus Liste).
6. **"Loggen"**. *Fertig, Scanner schließt, Snackbar mit Undo.* Für Mehrfachscans: Schalter "Weiter scannen" lässt die Kamera offen.

Fehlerfälle:
* Produkt nicht gefunden, ohne LLM: "Produkt nicht gefunden" mit **Nährwerte abfotografieren** (Texterkennung der Nährwerttabelle auf dem Gerät), **Manuell eingeben**, **Ähnliches suchen**. Das neue Produkt wird lokal gespeichert, optional an Open Food Facts beitragen.
* Produkt nicht gefunden, mit LLM: zusätzlich **Schätzen lassen** (Foto der Verpackung), Ergebnis mit Badge Schätzung.
* Keine Verbindung: Cache Treffer funktionieren; unbekannte Codes werden in einer Warteschlange gemerkt ("Wird nachgeladen").

### (f) Foto mit LLM schätzen

Voraussetzung: Token in Einstellungen gesetzt und geprüft. Ohne Token gibt es den Weg nicht; stattdessen einmalig im Log Sheet ein dezenter Hinweis "Fotos schätzen? In den Einstellungen ein LLM verbinden", dauerhaft ausblendbar.

1. Schnellleiste **"+ Hinzufügen"**, **"Foto schätzen"** (oder im Log Sheet).
2. *Vollbild Kamera, Auslöser, alternativ Fotomediathek.* Optionales Textfeld "Was ist drauf?" (verbessert die Schätzung).
3. *Ladezustand mit dem Foto im Hintergrund, Text "Schätze Kalorien", abbrechbar.* Es wird nur dieses Foto an den gewählten Anbieter gesendet (Hinweis beim ersten Mal).
4. *Ergebnis Sheet (großer Detent):* Gericht ("Spaghetti Bolognese"), erkannte Bestandteile als editierbare Zeilen mit Gramm (Nudeln 180 g, Sauce 150 g, Parmesan 10 g), Fragen zu versteckten Kalorien als Chips ("Mit Öl gekocht?", "Große Portion?"), Summe mit Spanne ("ca. 720 kcal, 650 bis 800"), Badge **Schätzung**.
5. Korrigieren durch Tippen auf Zeilen, Gramm Stepper, Zeile löschen oder hinzufügen. Treffer aus der Datenbank können eine Zeile ersetzen ("Durch Produkt ersetzen").
6. **"Loggen"**. *Logeintrag mit Flag Schätzung und Foto.* Im Tagebuch steht ein kleines Schätzung Badge.
7. Fehler: Token ungültig ("Token prüfen" führt in die Einstellungen), Zeitüberschreitung (erneut versuchen, manuell eingeben), nicht erkennbar ("Beschreib es kurz in Worten").

Variante Produktsuche: Liefert die Textsuche nach "Hafermilch Barista XY" keine Treffer, erscheint als letzte Zeile **"Schätzen lassen"** und das LLM liefert Nährwerte pro 100 ml, markiert als Schätzung, speicherbar als eigenes Produkt.

### (g) Meal Prep Charge kochen, einfrieren und Portionen später einplanen und loggen

1. Rezepte, Segment **Prep**, Rezept "Chili sin Carne" (Badge Prep, Haltbarkeit "4 Tage Kühlschrank, 3 Monate gefroren").
2. Im Rezeptdetail erscheint statt des normalen Portionswählers der **Chargenwähler**: "Charge für 8 Portionen" (Stepper), darunter "à 400 g pro Box" und die Nährwerte pro Box.
3. **"Einplanen"** wie Flow (a), z. B. Sonntag Nachmittag als "Prep" (Slot Snack oder freier Slot, angezeigt als Prep Kochtermin mit Topf Symbol). Alternativ direkt **"Auf die Liste"** mit Mengen für 8 Portionen.
4. Sonntag in Heute: Karte "Heute vorkochen: Chili, 8 Portionen" mit **"Kochen"** (Kochmodus).
5. Am Ende des Kochmodus: *Sheet "Charge fertig".* Portionen bestätigen (8), aufteilen per Stepper: Kühlschrank 3, Gefrierfach 5. *Haltbar bis wird automatisch berechnet und angezeigt.* **"Fertig"**.
6. *Prep Charge entsteht.* In Heute erscheint die Vorratskarte "Prep Vorrat: Chili 3 im Kühlschrank (bis Do), 5 gefroren (bis März)".
7. Später einplanen: Im Plan leeren Slot antippen, Reiter **Prep Vorrat**, "Chili, 1 Portion" antippen. *Portion wird reserviert, Zähler sinkt.* Gefrorene Portion: Hinweis "Am Vorabend auftauen" als Erinnerung am Vortag in Heute (keine Push, außer aktiviert).
8. Loggen: Karte in Heute **"Gegessen"**, Nährwerte pro Box werden geloggt. *Zähler sinkt.*
9. Kurz vor Ablauf: Vorratskarte hebt hervor "Noch 2 Boxen Chili, bis Donnerstag essen" mit **"Einplanen"**. Abgelaufene Portionen: **"Weggeworfen"** oder **"Doch gegessen"**.

### (h) Rezept aus Web oder Link importieren

1. In Safari oder Instagram **Teilen**, **Bunny Basket**. Alternativ in Rezepte Toolbar **"+"**, **"Link einfügen"** (Zwischenablage wird erkannt und angeboten).
2. *Teilen Erweiterung zeigt kurz "Wird importiert" und bietet "In Bunny Basket öffnen".* Ohne Netz: Link wird gemerkt, Import beim nächsten Start.
3. *Import Korrekturscreen (großes Sheet):* Foto, Titel, Portionen, Zeit, Zutatenliste, Schritte. Jede Zutat zeigt ihr Katalog Mapping als kleines Icon (Zwiebel Kachel) und Nährwert Abdeckung. Unsichere Zeilen sind markiert ("Nicht erkannt: 1 Schuss Weißwein", Tipp zum Zuordnen).
4. Oben Hinweis zur Qualität: "Strukturierte Daten erkannt" (Schema Daten der Seite) oder bei Social Videos "Aus Beschreibung gelesen, bitte prüfen". Mit LLM: bessere Extraktion aus Videobeschreibung, Untertiteln und Fotos von Kochbuchseiten.
5. Optional Kategorie **Prep** einschalten, dann erscheinen die Prep Felder (Haltbarkeit, einfrierbar, Gramm pro Box). Mit LLM werden diese vorgeschlagen und als Schätzung markiert.
6. **"Speichern"**. *Rezept im Rezeptbuch mit Originallink, Nährwerte pro Portion berechnet.* Direkt danach Aktionsleiste: **Einplanen**, **Auf die Liste**, **Fertig**.
7. Fehler: Seite nicht lesbar: "Konnte kein Rezept finden" mit **Text einfügen** (Rezepttext aus der Zwischenablage), **Foto der Seite** (mit LLM) oder **Manuell anlegen** mit Titel, Foto und Link vorbefüllt.


## 5. Onboarding

Ziel: unter 60 Sekunden bis zur ersten nutzbaren Liste. Kein Konto nötig für den Start. Keine Paywall, keine Bewertungsbitte. Jeder Schritt außer dem ersten hat **Überspringen** oben rechts. Berechtigungen (Kamera, Mitteilungen, Health) werden nicht hier, sondern beim ersten Gebrauch erfragt. Danach kontextbezogene Tipps (TipKit) einmal pro Bereich statt einer Tour.

**Screen 1: Willkommen**
* Illustration: Korb mit Gemüse, ein Paar Hasenohren lugen heraus (dezent, linear gezeichnet).
* Titel "Kochen, planen, einkaufen. Zusammen."
* Drei Zeilen mit Symbolen: Rezepte und Wochenplan, Liste nach Laufweg, Kalorien mit einem Tipp.
* Primär: **"Los geht's"**. Sekundär: "Ich wurde eingeladen" (Code oder Link).

**Screen 2: Wofür nutzt ihr Bunny Basket?** (Ziel)
* Mehrfachauswahl als große Kacheln: Einkaufen, Wochenplan, Rezepte sammeln, Kalorien zählen, Meal Prep.
* Wirkung: nur die Reihenfolge der Karten in Heute und ob der Kalorienring sichtbar ist. Nichts wird ausgeblendet.
* Primär: **"Weiter"**.

**Screen 3: Dein Name**
* Ein Textfeld, Avatar Farbe wählen (sechs Farben).
* Primär: **"Weiter"**.

**Screen 4: Haushalt einladen**
* Erklärung in einem Satz: "Liste, Plan und Rezepte teilt ihr. Kalorien bleiben privat."
* Primär: **"Einladung teilen"** (Share Sheet mit Link), sekundär: QR Code zeigen.
* Hier wird bei Bedarf das Konto per "Mit Apple anmelden" angelegt (für den Sync), sonst später.
* Überspringen.

**Screen 5: Kalorienziel (optional)**
* Nur wenn in Screen 2 "Kalorien zählen" gewählt; sonst übersprungen.
* Zwei Wege: **Ich kenne mein Ziel** (Zahl eingeben) oder **Ausrechnen** (Größe, Gewicht, Alter, Aktivität, Ziel halten, abnehmen, zunehmen; ein kompakter Screen, keine Abfolge).
* Hinweis: "Du kannst das jederzeit ändern."
* Überspringen.

**Screen 6: Euer Supermarkt**
* Auswahl als Liste: Billa und Billa Plus, Spar (Eurospar, Interspar), Hofer, Lidl, Penny, MPreis, Unimarkt, ADEG, Nah und Frisch, Anderer. Vorlagen je Kette in [laufwege-oesterreich.md](laufwege-oesterreich.md).
* Darunter Vorschau der Reihenfolge als kleine Icon Leiste (Obst, Brot, Kühlregal, ...), anpassbar später in der Liste.
* Primär: **"Weiter"**.

**Screen 7: KI Helfer (optional)**
* Titel "Fotos schätzen und Rezepte besser importieren".
* Erklärung: eigener API Token, Kosten beim Anbieter, Daten gehen nur beim Benutzen an den Anbieter.
* Anbieter Auswahl (Anthropic, OpenAI, Google, eigener Endpunkt), Feld für Token (sicher, im Schlüsselbund), **"Verbindung prüfen"**.
* Primär: **"Später"** (bewusst gleichrangig), Sekundär nach erfolgreichem Test: **"Speichern"**.

**Screen 8: Fertig**
* "Eure Liste ist bereit." Drei Startaktionen als Karten: **Erste Artikel hinzufügen** (öffnet Katalog), **Rezept importieren**, **Woche planen**.
* Vorbefüllt: Katalog, vier Beispielrezepte (eins davon Prep), damit nichts leer ist.


## 6. Screenliste

Format pro Screen: Zweck, Inhalt von oben nach unten, primäre Aktion, Zustände.

### 6.1 Heute (Tab)
* **Zweck:** Tagescockpit. Was essen wir heute, was habe ich gegessen, was ist zu tun.
* **Inhalt:**
  * Large Title "Heute" mit Datum, rechts Avatar Wechsler (Max, Diana) und Profilbild für Einstellungen.
  * Kalorienkarte: großer Ring "Noch 1.240 kcal" (Restbudget), daneben drei kleine Makro Balken (Eiweiß, Kohlenhydrate, Fett) mit Zahlen. Tipp öffnet Tagesübersicht.
  * Mahlzeitenkarten in Tagesreihenfolge (Frühstück, Mittag, Abend, Snack): Foto, Titel, kcal für meine Portion, Status beider Personen, Knöpfe **Gegessen** und **Kochen**. Ungeplante Slots: dezente Zeile "Nichts geplant, + loggen oder einplanen".
  * Prep Vorratskarte (nur wenn Vorrat vorhanden).
  * Einkaufskarte (nur wenn offene Artikel für Gerichte der nächsten 3 Tage): "7 Zutaten für Mi und Do fehlen noch".
  * Vorschau Morgen (eine Zeile).
* **Primäre Aktion:** "Gegessen" auf der nächsten anstehenden Mahlzeit.
* **Zustände:**
  * Leer (nichts geplant, nichts geloggt): Hase mit leerem Teller, "Heute noch nichts geplant", Knöpfe **Woche planen** und **Mahlzeit loggen**.
  * Ohne Kalorienziel: Ring zeigt "Gegessen 820 kcal" ohne Restbudget, Link "Ziel setzen".
  * Geladen: wie oben.
  * Fehler: Sync Problem als schmale Leiste oben "Offline, Änderungen werden später synchronisiert". Inhalte bleiben benutzbar.

### 6.2 Tagesübersicht Kalorien (Push aus Heute)
* **Zweck:** Tagebuch des Tages und Wochentrend.
* **Inhalt:**
  * Datumsleiste (Wochentage, wischen für vorige Woche).
  * Zusammenfassung als Text ("1.760 von 2.000 kcal, Eiweiß 92 g von 110 g").
  * Ring groß, Makro Balken mit Zahlen.
  * Abschnitte Frühstück, Mittag, Abend, Snack mit Logeinträgen (Name, Menge, kcal, Quelle Symbol, Badge Schätzung). Wischen links: Löschen (mit Undo), Tipp: bearbeiten.
  * "+ Hinzufügen" pro Abschnitt.
  * Wochendiagramm: Balken pro Tag mit Ziellinie, Kernaussage als Titel ("Diese Woche im Schnitt 1.890 kcal").
  * Aktionen: "Gestern wiederholen" pro Mahlzeit (mit Vorschau, nicht blind).
* **Primäre Aktion:** Hinzufügen (Log Sheet).
* **Zustände:** Leer ("Noch nichts geloggt" plus geplante Gerichte als Vorschläge), geladen, Fehler (Health Sync fehlgeschlagen: Hinweis mit Erneut versuchen).

### 6.3 Plan Woche (Tab)
* **Zweck:** Einfacher Wochenplan für sieben Tage.
* **Inhalt:**
  * Large Title "Plan", darunter Wochenwähler "Diese Woche 14. bis 20. Dez" mit Pfeilen (vorige, nächste; weiter als eine Woche voraus nur durch weiteres Wischen, keine Monatsansicht).
  * Merkliste "Bald kochen" (horizontale Leiste kleiner Rezeptkarten, ziehbar in Slots). Ausblendbar.
  * Vertikale Liste von Tageskarten (heute hervorgehoben, vergangene Tage gedimmt): Wochentag, Datum, Slots Mittag und Abend als Plan Slots (Frühstück und Snack nur, wenn in den Einstellungen eingeblendet oder belegt), unten geplante kcal pro Person klein ("Max 2.050, Diana 1.720").
  * Toolbar: **Auf die Liste** (Symbol), Menü (Letzte Woche wiederholen, Woche leeren).
* **Primäre Aktion:** Leeren Slot antippen (Rezept wählen). Sekundär: Auf die Liste.
* **Zustände:**
  * Leer: Slots als gestrichelte Platzhalter "+", oben Karte "Woche planen in 3 Schritten" mit Knopf **Letzte Woche wiederholen** (falls vorhanden) und **Aus Bald kochen verteilen**.
  * Geladen: wie oben.
  * Fehler: Rezept gelöscht, aber noch geplant: Slot zeigt "Rezept nicht mehr vorhanden" mit Ersetzen.

### 6.4 Slot Sheet (aus Plan)
* **Zweck:** Slot füllen oder bearbeiten.
* **Inhalt:** Titel "Mittwoch Mittag", Suchfeld, Reiter Meine, Prep Vorrat, Entdecken, Freitext ("Auswärts"). Bei belegtem Slot: Gericht, Portionen Stepper, für wen (Beide, Max, Diana), Doppelt kochen Schalter, Tauschen, Entfernen.
* **Primäre Aktion:** Rezept antippen.
* **Zustände:** Leer (keine Rezepte: Entdecken zuerst), Suche ohne Treffer ("Neues Rezept 'Linsen' anlegen" oder "Online suchen").

### 6.5 Rezeptbuch (Tab Rezepte)
* **Zweck:** Eigene Rezepte finden, Prep Rezepte, Neues entdecken.
* **Inhalt:**
  * Large Title "Rezepte", Toolbar "+" (Neu, Link einfügen, Foto mit LLM).
  * Suchfeld (Titel, Zutat, Tag).
  * Segmented Control: **Meine**, **Prep**, **Entdecken**.
  * Meine: Filterchips (Sammlungen, Schnell unter 30 Min, Vegetarisch, Zuletzt gekocht), Sortierung im Menü (Neueste, A bis Z, Zuletzt gekocht). Raster aus Rezeptkarten (zwei Spalten).
  * Prep: dieselben Karten mit Haltbarkeit und Chargengröße, oben Karte "Im Vorrat: Chili 3, Curry 2".
  * Entdecken: Online Suche über öffentliche Rezeptquellen, Treffer mit Quelle. Eigene Rezepte erscheinen bei der Suche immer zuerst.
* **Primäre Aktion:** Rezept öffnen.
* **Zustände:** Leer (Beispielrezepte sichtbar plus Karte "Lieblingsrezept importieren" mit Anleitung Teilen Menü), geladen, Fehler (Entdecken offline: "Online Suche braucht Internet. Deine Rezepte sind offline verfügbar").

### 6.6 Rezeptdetail (Push)
* **Zweck:** Rezept ansehen und in den Kreislauf schicken.
* **Inhalt:**
  * Hero Foto (scrollt unter die Navigation), Titel, Quelle mit Link, Zeit, Badges (Prep, Vegetarisch).
  * Nährwertzeile pro Portion: kcal und drei Makros, mit Abdeckungsgrad ("aus 9 von 10 Zutaten"). Tipp zeigt Details.
  * Portionswähler (Stepper). Bei Prep: Chargenwähler, Gramm pro Box, Haltbarkeit (Kühlschrank, Gefrierfach), Auftauhinweis.
  * Zutatenliste skaliert, jede mit Katalog Icon; Basisvorrat grau markiert.
  * Schritte (bei Prep optional gruppiert: Vorbereiten, Fertigstellen).
  * Notizen (eigene, geteilt im Haushalt).
  * Fixierte Aktionsleiste unten: **Einplanen** (primär), **Auf die Liste**, **Kochen**, Menü (Loggen, Bearbeiten, Teilen, Löschen).
* **Primäre Aktion:** Einplanen.
* **Zustände:** Geladen; Nährwerte unvollständig ("2 Zutaten ohne Nährwerte, zuordnen"); Import aus Web noch nicht geprüft (Hinweisleiste); Fehler beim Bild (Platzhalter mit Icon).

### 6.7 Kochmodus (Vollbild)
* **Zweck:** Freihändig kochen.
* **Inhalt:** Bildschirm bleibt an. Oben Fortschritt (Schritt 3 von 8) und Schließen. Ein Schritt groß (Title 2), darunter die für diesen Schritt benötigten Zutaten mit Mengen. Erkannte Timer als Knopf ("10 Min starten", läuft als Live Activity weiter). Wischen oder große Tippflächen links und rechts. Seitliche Leiste "Alle Zutaten" (abhakbar).
* **Primäre Aktion:** Weiter.
* **Abschluss:** Letzter Schritt zeigt **"Fertig gekocht"**: bei normalem Rezept Angebot "Jetzt loggen" für beide Personen (jede nur sich selbst), bei Prep das Sheet "Charge fertig" (Flow g).
* **Zustände:** Ohne Schritte (nur Link): "Dieses Rezept hat keine Schritte" mit Originalquelle öffnen.

### 6.8 Einkaufsliste (Tab Liste)
* **Zweck:** Schnell hinzufügen, im Laden schnell abhaken.
* **Inhalt:**
  * Large Title "Liste", darunter Ladenwähler ("Billa Ecke") und Ansicht Umschalter (Kacheln oder Zeilen).
  * Eingabefeld "Was brauchst du?" fixiert oben; Fokus öffnet die Katalogsuche (6.9).
  * Abteilungen im Laufweg, jeweils Überschrift mit Icon und Anzahl. Darunter Item Kacheln (3 oder 4 pro Zeile) oder Listenzeilen. Unter der Kachel klein: Menge, Notiz, Avatarpunkt des Hinzufügers, Rezeptsymbol wenn aus Rezept.
  * "Im Wagen" als eingeklappte Leiste je Abteilung oder gesammelt am Ende (Einstellung, Standard am Ende).
  * Zuletzt verwendet (Kacheln, Tipp setzt wieder auf die Liste).
  * Basisvorrat Knopf ("Stammartikel" mit einem Tipp).
* **Primäre Aktion:** Hinzufügen über Eingabefeld; im Laden: Kachel antippen.
* **Zustände:**
  * Leer: "Alles erledigt" mit Hase und Korb, darunter Zuletzt verwendet und **Woche auf die Liste** (falls Plan vorhanden).
  * Geladen: wie oben.
  * Fehler: offline (Leiste), Konflikt (beide ändern Menge: "Diana hat 2 statt 1 eingetragen" mit Übernehmen).

### 6.9 Item Katalog und Suche (Sheet groß aus Liste)
* **Zweck:** Bring! artiges schnelles Hinzufügen.
* **Inhalt:**
  * Suchfeld mit Tastatur offen. Während der Eingabe: Treffer als Kacheln (Katalog, eigene Artikel, Historie mit Notiz). Erster Treffer per Return hinzufügbar. Mehrere Artikel per Komma ("Milch, Eier, Brot").
  * Ohne Eingabe: Abteilungen als Abschnitte mit allen Katalog Kacheln, oben Zuletzt verwendet und Stammartikel.
  * Kachelzustand: auf der Liste (gefüllt, Akzentfarbe) oder nicht (neutral). Tipp schaltet um.
  * Unbekannter Begriff: Kachel "'Tahin' als neuen Artikel anlegen" mit vorgeschlagener Abteilung (mit LLM genauer); Abteilung per Tipp änderbar.
  * Zeile "Scannen" für Produkt per Barcode.
* **Primäre Aktion:** Kachel antippen.
* **Zustände:** Leer (nie, Katalog ist vorbefüllt), keine Treffer (Anlegen), Fehler (nicht vorhanden, da offline).

### 6.10 Scanner (Vollbild)
* **Zweck:** Barcode erfassen für Log, Liste oder Zutat.
* **Inhalt:** Kamera, Sucherrahmen, Taschenlampe, Schließen, Ziel Hinweis unten ("Zum Loggen" oder "Für die Liste"), Schalter Weiter scannen, Eingabe Barcode manuell. Nach Erkennung Produktkarte als Sheet (siehe Flow e).
* **Primäre Aktion:** Automatische Erkennung, dann Loggen oder Hinzufügen.
* **Zustände:** Keine Kamera Berechtigung (Erklärung plus Einstellungen öffnen, alternativ manuelle Eingabe), nicht gefunden (Flow e Fehlerfälle), offline (Warteschlange).

### 6.11 Log Sheet (mittlerer und großer Detent)
* **Zweck:** Alles, was gegessen wurde, schnell erfassen.
* **Inhalt:**
  * Kopf: Mahlzeit (vorbelegt nach Uhrzeit) und Datum, Person (aktive).
  * Suchfeld über alles: Geplantes heute, Prep Vorrat, eigene Rezepte, Produkte (Open Food Facts), Verlauf.
  * Schnellwege als Knöpfe: **Scannen**, **Foto schätzen** (nur mit LLM), **Beschreiben** (nur mit LLM), **Schnelle Kalorien**.
  * Ohne Eingabe: Abschnitte "Heute geplant", "Häufig", "Zuletzt".
  * Nach Auswahl: Mengenwahl (Portion, Bruchteile, Gramm) mit Live kcal, Knopf **Loggen**.
* **Primäre Aktion:** Treffer antippen, Loggen.
* **Zustände:** Keine Treffer ("Produkt scannen" oder mit LLM "Schätzen lassen" oder "Manuell eingeben"), Datenbank nicht erreichbar (lokaler Cache, Hinweis), Fehler LLM (siehe Flow f).

### 6.12 Import Korrekturscreen (Sheet groß)
* Siehe Flow (h). Primäre Aktion Speichern. Zustände: Lädt (Skelett), teilweise erkannt (markierte Zeilen), nicht erkannt (Alternativen).

### 6.13 Einstellungen (Push aus Profilbild in Heute)
* **Zweck:** Alles Konfigurierbare an einem Ort.
* **Inhalt** (gruppierte Liste):
  * Haushalt: Name, Mitglieder, Einladen, Füreinander loggen erlauben.
  * Ich: Name, Avatar, Kalorienziel, Makroziele, Portionsfaktor, Apple Health.
  * Plan: Slots einblenden (Frühstück, Snack), Wochenstart (Montag Standard).
  * Liste: Läden und Abteilungsreihenfolge (ziehen zum Sortieren), eigene Kategorien, eigene Artikel, Stammartikel, Im Wagen Position.
  * **KI Helfer (LLM):** Anbieter, Modell (vorausgefüllt mit sinnvollem Standard), API Token (sicheres Feld, gespeichert im Schlüsselbund, nur auf diesem Gerät), **Verbindung prüfen** mit Ergebnis (verbunden, ungültig, kein Guthaben), Schalter pro Funktion (Foto schätzen, Produkt schätzen, Rezeptimport verbessern, Zutaten zuordnen), Datenschutzhinweis, **Token entfernen**.
  * Mitteilungen: Partner hat Artikel hinzugefügt, Einkauf erledigt, Prep läuft ab (je einzeln).
  * Darstellung: System, Hell, Dunkel; ruhiger Modus (blendet Makros aus, nur kcal).
  * Daten: Export (JSON, PDF, Liste als Text), Import (Paprika, Text), Konto, Löschen.
  * Hilfe: Tipps erneut zeigen, Kontakt.
* **Primäre Aktion:** keine, pro Unterseite.
* **Zustände:** LLM nicht verbunden (grauer Status "Nicht eingerichtet"), Test läuft, Fehler mit Klartext.

### 6.14 Onboarding
* Siehe Kapitel 5, acht Screens. Zustände: Einladung angenommen (Screens 2, 4, 6 entfallen, Haushalt ist schon eingerichtet), offline (Konto später, alles lokal).

### 6.15 Weitere kleine Screens
* Rezepteditor (Vollbild Sheet): Felder, Zutatenzeilen mit Mapping, Prep Schalter.
* Charge fertig Sheet (Flow g).
* Einkauf erledigt Sheet (Flow c).
* Auf die Liste Vorschau (Flow b).
* Haushalt einladen (Share Sheet, QR).


## 7. Komponenteninventar

Alle Komponenten in Hell und Dunkel, Dynamic Type bis mindestens XXL, VoiceOver Labels, Mindest Tippfläche 44 mal 44 pt.

**Buttons**
* Primär (gefüllt, Kleegrün, weiße Schrift, Höhe 50, Radius 14), Sekundär (getönt, Kleegrün 12 Prozent), Tertiär (nur Text), Destruktiv (Rot System), Icon Button (rund 44), Knopf in Karte (kompakt, Höhe 36, Kapsel).
* Zustände: normal, gedrückt, deaktiviert, lädt (Spinner ersetzt Label).

**Schnellleiste (Tab Bar Zubehör)**
* Zweigeteilte Kapsel: "+ Hinzufügen" und Scan. Variante Einkauf läuft (Fortschritt). Variante minimiert (inline neben Tab Bar).

**Tab Bar**
* System Tab Bar iOS 26 (Liquid Glass), vier Tabs, gefüllte SF Symbols, einwortige Labels. Badge nur auf Liste.

**Item Kachel (Bring! Stil)**
* Quadratisch ca. 84 mal 84 pt (4 pro Zeile auf 393 pt Breite bei 16 pt Rand und 8 pt Abstand). Gezeichnetes Icon (einheitlicher Illustrationsstil, zweifarbig), Name darunter (Footnote, zwei Zeilen), Menge oder Notiz (Caption 2).
* Zustände: Katalog neutral, auf der Liste (gefüllt Karotte hell), im Wagen (blass, Haken), neu vom Partner (Glanz plus Avatarpunkt), aus Rezept (kleines Topf Symbol).

**Listenzeile**
* Kompakte Variante der Kachel: Icon 28, Name, Menge rechts, Untertitel Herkunft ("für Linsencurry"), Haken Kreis links. Wischaktionen: Löschen, Menge.

**Abteilungsüberschrift**
* Icon, Name, Anzahl, optional Ziehgriff im Sortiermodus.

**Rezeptkarte**
* Größen: Raster (2 Spalten, Foto 4 zu 3), Leiste (klein für Bald kochen und Vorschläge), Zeile (Suche). Inhalt: Foto, Titel (2 Zeilen), Zeit, kcal pro Portion, Badges. Variante Online mit Quellenlogo Text.

**Plan Slot**
* Leer (gestrichelt, Plus, Slotname), belegt (Mini Foto, Titel, Portionen, Personenpunkte), Prep Portion (Badge Prep, Schneeflocke wenn gefroren), Rest (Badge Rest), Freitext, gegessen (Haken), vergangen (gedimmt). Zieh Zustand (angehoben).

**Tageskarte (Plan)**
* Kopf (Wochentag, Datum, heute Markierung), Slots, Fußzeile geplante kcal je Person.

**Mahlzeitenkarte (Heute)**
* Foto, Slot Label, Titel, kcal meine Portion, Status beider Personen, Knöpfe Gegessen und Kochen. Zustände: geplant, gekocht, gegessen, nichts geplant.

**Makro Ring und Makro Balken**
* Großer Ring für kcal (Restbudget im Zentrum als Zahl, Label darunter), drei Balken für Eiweiß, Kohlenhydrate, Fett, immer mit Zahl und Label (nie nur Farbe). Überschreitung: Ring schließt sich, Rest wird als "120 kcal über Ziel" in neutralem Ton gezeigt, kein Alarmrot. Ruhiger Modus: nur Zahl.

**Wochendiagramm**
* Swift Charts Balken, Ziellinie gestrichelt, Titel mit Kernaussage, Audio Graph Unterstützung.

**Sheets**
* Mittlerer und großer Detent mit Grabber; Kopf mit Abbrechen links, Fertig oder primäre Aktion rechts bzw. fixiert unten. Nur ein Sheet gleichzeitig: Folge Sheets ersetzen das vorige.
* Typen: Schnell Sheet, Slot Sheet, Log Sheet, Produktkarte, Vorschau Auf die Liste, Charge fertig, Einkauf erledigt.

**Segmented Control**
* System Segmented Control (Meine, Prep, Entdecken; Diese Woche, Nächste Woche; Loggen, Auf die Liste; Kacheln, Zeilen).

**Stepper und Mengenwahl**
* Portionen Stepper (0,5 Schritte), Gramm Feld mit Einheit, Chip Vorschläge.

**Chips**
* Filter (umschaltbar), Vorschlag (einmal), Gericht in Vorschau (abwählbar).

**Snackbar mit Undo**
* Unten über der Schnellleiste, 4 Sekunden, Text plus eine Aktion (Rückgängig) plus optional zweite (Portion ändern).

**Empty State**
* Illustration (Hase, Korb, Teller), Titel, ein Satz, eine primäre und optional eine sekundäre Aktion.

**Badges**
* **Prep** (Frost Blau, Topf Symbol), **Gefroren** (Schneeflocke), **Schätzung** (Lavendel, Funkelsymbol `sparkles`, Text immer ausgeschrieben), **Rest**, **Neu** (Partner), **Basisvorrat** (grau), **Verifiziert** (Häkchen), **Offline** (Wolke).
* Badges kombinieren immer Symbol und Text.

**Statusleisten**
* Offline, Sync Konflikt, Import ungeprüft.

**Avatar und Personenpunkt**
* Kreis mit Initiale in Personenfarbe; Punkt 8 pt als Hinzugefügt von Marker.

**Formularfelder**
* Textfeld, sicheres Feld (Token), Suchfeld, Zutatenzeile mit Mapping Icon.

**Kamera Overlays**
* Barcode Sucherrahmen, Foto Auslöser, Ladezustand mit Foto im Hintergrund.


## 8. Visuelle Richtung

### 8.1 Stimmung
Ein heller Morgen in einer aufgeräumten Küche: frisches Grün, warmes Licht, viel Luft. Freundlich und warm wie ein Korb vom Wochenmarkt, ruhig wie eine Notiz am Kühlschrank. "Bunny" schwingt mit über Karotte als Akzent, Klee als Grundfarbe, weiche Rundungen und eine linear gezeichnete Hasenfigur, die nur in Leerzuständen, Onboarding und App Icon auftaucht (nie in Bedienelementen, keine Comicaugen, keine Babysprache). Texte duzen, kurz, sachlich, mit gelegentlichem Augenzwinkern ("Alles im Korb").

### 8.2 Farben

| Rolle | Name | Hell | Dunkel | Einsatz |
|---|---|---|---|---|
| Primär | Klee | `#2F7A4B` | `#7BD39A` | Primäre Buttons, aktive Tabs, Links, Fortschritt |
| Primär getönt | Klee hell | `#E8F2EA` | `#1E3326` | Sekundäre Buttons, ausgewählte Chips |
| Akzent | Karotte | `#E8743B` | `#F2915A` | Kacheln auf der Liste, Kalorienring, Highlights. Text auf Karotte immer dunkel `#1F2A24` |
| Hintergrund | Hafer | `#FAF7F2` | `#161A18` | Bildschirmhintergrund (warm statt reinweiß) |
| Fläche | Sahne | `#FFFFFF` | `#202523` | Karten, Sheets |
| Text primär | Waldboden | `#1F2A24` | `#F2F1EC` | Fließtext, Titel |
| Text sekundär | Moos grau | `#6B746E` | `#9FA8A2` | Untertitel, Metadaten |
| Prep | Frost | `#2F6FA8` | `#8DB8E8` | Prep und Gefroren Badges |
| Schätzung | Lavendel | `#6E5BC7` | `#B3A6F0` | Schätzung Badge, LLM Funktionen |
| Erfolg | System Grün | | | Haken, verbunden |
| Fehler | System Rot | | | nur Destruktives und echte Fehler, nie für Kalorienüberschreitung |

Makrofarben: Eiweiß Karotte, Kohlenhydrate Weizen `#D9A93A` (dunkel `#E8C26A`), Fett Salbei `#7FA68A` (dunkel `#9CC4A7`); immer mit Label und Zahl.

Geprüfte Kontraste (WCAG): Klee auf Weiß 5,2 zu 1, Klee auf Hafer 4,9 zu 1, Waldboden auf Hafer 13,9 zu 1, Moos grau auf Hafer 4,5 zu 1, Waldboden auf Karotte 4,9 zu 1, Frost und Lavendel mit weißer Schrift je 5,3 zu 1, Dunkel Varianten auf `#161A18` jeweils über 7 zu 1. Karotte als Textfarbe auf Weiß (3,0 zu 1) ist nur für große Zahlen ab 24 pt fett erlaubt.

Tab Bar: monochrom mit Klee als Tint (HIG: keine ähnliche Farbe zwischen Tab Labels und bunten Inhalten). Fotos und Kacheln liefern die Farbe, die Oberfläche bleibt ruhig.

### 8.3 Typografie
* SF Pro (System), Dynamic Type mit den Textstilen von iOS. SF Pro Rounded nur für große Zahlen (Kalorienring, Mengen auf Kacheln), um die freundliche Note zu tragen, ohne Fließtext kindlich wirken zu lassen.
* Hierarchie: Large Title (34) für Tab Titel, Title 2 (22) für Rezepttitel und Kochmodus Schritte, Headline (17 semibold) für Kartentitel, Body (17) für Text, Subheadline (15) für Metadaten, Footnote (13) für Kachelnamen, Caption 2 (11) für Mengen unter Kacheln.
* Zahlen tabellarisch (monospaced digits) in Listen und Tagebuch.

### 8.4 Formen, Ikonografie, Bewegung
* Radien: Karten 20, Kacheln 16, Buttons 14, Chips Kapsel. Fotos mit leicht kleinerem inneren Radius.
* SF Symbols für UI, eigener Illustrationsstil nur für Katalog Icons (zweifarbig, gefüllte Flächen in Pastell mit Kontur in Waldboden, einheitliche 2 pt Strichstärke) und Leerzustände.
* Liquid Glass nur für Systemchrom (Tab Bar, Schnellleiste, Toolbars). Inhalte auf festen Flächen.
* Bewegung: kurze Federanimationen (Kachel in den Wagen, Ring füllt sich), haptisches Feedback bei Abhaken, Scan und Loggen. Reduzierte Bewegung respektieren.

### 8.5 Hell und Dunkel
* Hell: Hafer Hintergrund, weiße Karten, leichte Schatten (Y 2, Blur 8, 6 Prozent).
* Dunkel: warmes Fast Schwarz `#161A18` mit leicht grünem Stich, Karten `#202523`, keine Schatten, sondern Flächenabstufung. Fotos werden nicht abgedunkelt. Katalog Icons haben eine Dunkel Variante mit hellerer Kontur.

### 8.6 Abstände (8 pt Raster)
* Grundeinheit 8, Feinschritt 4 für Text zu Icon.
* Bildschirmrand 16 (Standard iPhone), Kartenpadding 16, Abstand zwischen Karten 16, Abschnittsabstand 24 bis 32.
* Kachelraster: 8 Abstand, 16 Rand. Listenzeilen Mindesthöhe 44, Standard 56.
* Aktionsleisten unten: 16 Padding plus Safe Area.


## 9. Priorisierung

### 9.1 Erste Design Runde (MVP)
Der vollständige Kreislauf in seiner einfachsten Form, ohne den die Nutzerwünsche nicht erfüllt sind:

1. **Liste:** Einkaufsliste mit Kacheln und Zeilen, Item Katalog und Suche, Laufweg Sortierung mit einem Laden und Vorlagen, Abteilung korrigieren (gelernt), eigene Artikel, Zuletzt verwendet, Undo, Live Sync Zustände, Einkauf erledigt Sheet.
2. **Rezepte:** Rezeptbuch (Meine, Prep), Rezeptdetail mit Nährwerten pro Portion und Portionswähler, Rezepteditor, Import per Link mit Korrekturscreen, Kochmodus (Grundversion mit Timern).
3. **Prep:** Prep Felder am Rezept, Chargenwähler, Charge fertig Sheet, Prep Vorratskarte, Prep Portion einplanen und loggen.
4. **Plan:** Wochenansicht mit Slots, Slot Sheet, Einplanen aus Rezept, Auf die Liste mit Vorschau und Zusammenführung.
5. **Heute und Kalorien:** Heute mit Mahlzeitenkarten und Gegessen, Kalorienring, Tagesübersicht, Log Sheet, Barcode Scanner mit Open Food Facts, Produkt nicht gefunden Weg.
6. **LLM:** Einstellungen KI Helfer (Token, Test), Foto schätzen Flow, Produkt schätzen bei Nulltreffern, Schätzung Badge.
7. **Onboarding** (acht Screens) und **Einstellungen** Grundstruktur, Haushalt einladen.
8. **Designsystem Basis:** Farben, Typo, alle Komponenten aus Kapitel 7, Hell und Dunkel, Leer und Fehlerzustände der Haupt Screens.

### 9.2 Zweite Runde (Sollte)
* Entdecken: Online Rezeptsuche mit Quellen.
* Merkliste Bald kochen, Tauschen, Doppelt kochen und Reste, Letzte Woche wiederholen.
* Geplante kcal pro Tag und Person im Plan, Wochendiagramm.
* Stammartikel Set, mehrere Läden, mehrere Listen (Drogerie, Markt).
* Apple Health, Gestern wiederholen, Füreinander loggen.
* Prep Schrittgruppen Vorbereiten und Fertigstellen, Auftau Erinnerung.
* Nährwerttabelle abfotografieren (Texterkennung), Import aus Foto mit LLM.
* Export und Import (Paprika, Text).

### 9.3 Später (Kann)
* Widgets, Siri, Apple Watch, Live Activity für Einkauf.
* Gemeinsame Prep Session über mehrere Rezepte (LLM Reihenfolge).
* Ein Knopf Vorschlag "3 Gerichte aus meinem Rezeptbuch" (LLM), bewusst ohne Konfiguration.
* Preise und Summe, dezente Streaks, adaptives Kalorienziel.
* iPad Layout mit Seitenleiste.

### 9.4 Bewusst nicht
* Monatsplan, Planungsregeln, automatischer Wochengenerator mit Einstellungen.
* Ampelbewertungen von Lebensmitteln.
* Werbung, Angebote, Paywall im Onboarding, KI Abo.
* Eigener Tab für Kalorien oder Meal Prep.


## Offene Fragen für das Paar
1. Frühstück standardmäßig im Plan anzeigen oder nur Mittag und Abend? (Vorschlag: nur Mittag und Abend, Frühstück einblendbar.)
2. Welcher Supermarkt ist der Hauptladen? (Bestimmt die Standard Reihenfolge.)
3. Sollen beide füreinander loggen dürfen, oder bleibt das Tagebuch strikt privat? (Vorschlag: privat, Option in den Einstellungen.)
4. Welcher LLM Anbieter wird genutzt? (Bestimmt Standardmodell und Hinweistexte.)
