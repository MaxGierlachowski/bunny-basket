# Best Practices für Bunny Basket

Stand: 18.12.2026. Grundlage sind die fünf Rechercheberichte in diesem Ordner (`einkaufsliste.md`, `kalorien-tracker.md`, `rezeptbuch.md`, `essensplan.md`, `meal-prep.md`). Es wurde keine neue Webrecherche durchgeführt. Alle Quellen und Zitate stammen aus diesen Berichten. Die Gewichtung folgt den konkreten Wünschen des Paares: Einkaufsliste wie Bring!, Produktdatenbank mit Barcode Scanner, optionales LLM mit eigenem API Token, einfacher Wochenplan ohne Konfigurationsballast, Meal Prep als Rezeptkategorie.

Prioritäten: **Muss** = ohne das erfüllt die App die Nutzerwünsche nicht. **Sollte** = deutlich gelobt und passend, aber nicht für die erste Version zwingend. **Kann** = nett, nur wenn es die Einfachheit nicht gefährdet.


## 1. Kurzfazit

Keine App am Markt verbindet Rezeptbuch, Wochenplan, Einkaufsliste und Kalorien Tracker nahtlos; selbst Lifesum und MyFitnessPal verbinden Plan, Liste und Tracking nur lose, und Rezept Apps wie ReciMe zeigen Nährwerte nur gegen Abo. Mit der Abschaltung von Mealime im Oktober 2026 ohne Datenexport suchen viele Nutzer eine Alternative, und im DACH Raum gibt es keine führende, deutschsprachige, metrische Meal Prep oder Planungs App. Bunny Basket positioniert sich deshalb als ruhige Haushalts App für zwei, die den Kreislauf "Rezept finden, für Mittwochmittag einplanen, Zutaten zusammengeführt und nach Supermarktgang sortiert einkaufen, gekochte Portion mit einem Tipp loggen" ohne Brüche abbildet. Die Einkaufsliste übernimmt das beliebte Bring! Prinzip (Katalog mit Icons, schnell suchen, automatisch nach Ladenweg sortiert), vermeidet aber dessen Schwächen wie starre Kategorien und aufgedrängte Angebote. Barcode Scan bleibt immer frei, ein optionales LLM mit eigenem Token schließt Datenbanklücken und schätzt Kalorien aus Fotos, und der Verzicht auf Werbung, Dark Patterns und Konfigurationsmonster ist selbst Teil des Versprechens.


## 2. Best Practices je Bereich

### 2.1 Einkaufsliste

**E1. Vordefinierter Artikelkatalog mit Icon Kacheln** (Muss)
* Was: Hunderte vorgefertigte Lebensmittel als Kacheln mit gezeichnetem Produktsymbol. Antippen im Katalog setzt den Artikel auf die Liste, Antippen auf der Liste hakt ab. Menge oder Marke ("2x", "Bio", "1 kg") steht klein unter dem Icon.
* Vorbild: Bring!
* Warum Nutzer es lieben: Produkte werden im Laden schneller erkannt ([heise](https://heise.de/-4883163)), sogar Kinder können die Kachelliste bedienen ([Hackceleration](https://hackceleration.com/labs/use-case/shared-grocery-list-app)), Icon Darstellung und Oberfläche werden in Rezensionen gelobt ([App Store DE](https://apps.apple.com/de/app/bring-einkaufsliste-rezepte/id580669177)).

**E2. Schnellsuche mit Autovervollständigung aus Katalog und eigener Historie** (Muss)
* Was: Tippen, Vorschlag antippen, fertig. Die Vorschläge kombinieren Katalogartikel mit früheren eigenen Einträgen samt gespeicherter Notiz (Marke, Größe). Mehrere Artikel auf einmal eingeben.
* Vorbild: AnyList (Historie mit Notizen), OurGroceries (Suche in früheren Artikeln)
* Warum Nutzer es lieben: Wiederholungskäufe werden zu einem Tipp ([The Sweet Setup](https://thesweetsetup.com/apps/anylist-favorite-grocery-shopping-app/)); OurGroceries wird für niedrigschwellige Bedienung gelobt ([Verbraucherzentrale](https://www.verbraucherzentrale.de/wissen/lebensmittel/nachhaltige-ernaehrung/apptest-ourgroceries-die-einkaufsliste-fuer-die-ganze-familie-97250)).

**E3. Automatische Sortierung nach Supermarktlaufweg (Eingang bis Kasse)** (Muss)
* Was: Jeder Artikel hat eine Abteilung; die Liste zeigt die Abteilungen in typischer Reihenfolge eines österreichischen Supermarkts (Obst und Gemüse, Brot, Kühlregal, Fleisch, Trockenware, Getränke, Tiefkühl, Drogerie). Reihenfolge pro Laden anpassbar.
* Vorbild: AnyList (Kategorien in Gangreihenfolge pro Laden), Bring! (Kategorien nach Supermarktgängen), KptnCook (Liste nach Supermarkt geordnet)
* Warum Nutzer es lieben: Sortierung nach Laufweg wird als größter Zeitsparer genannt ([inside digital](https://www.inside-digital.de/news/einkaufslisten-app-listonic-ki-funktion-supermarkt)); "Kategorie pro Gang in Laufreihenfolge anlegen" ([JustUseApp](https://justuseapp.com/en/app/522167641/anylist-grocery-shopping-list/reviews)); Einkaufsliste "nach Supermärkten geordnet" (tomcat56908, [App Store DE](https://apps.apple.com/de/app/kptncook-rezepte-kochen/id795495986?see-all=reviews&platform=iphone)).

**E4. Kategorien lernen aus Korrekturen, eigene Kategorien und eigene Artikel leicht anlegen** (Muss)
* Was: Verschiebt jemand "Tofu" ins Kühlregal, merkt sich die App das für den Haushalt. Eigene Kategorien (z. B. Reinigungsmittel) und eigene Katalogartikel mit eigenem Icon oder Foto in zwei Taps.
* Vorbild: Apple Erinnerungen (lernt aus Drag and Drop), AnyList (gemerkte Kategorie pro Artikel), OurGroceries (eigene Kategorien, Fotos von Lieblingsprodukten)
* Warum Nutzer es lieben: Fehlende eigene Kategorien sind die häufigste Bring! Kritik, ein Nutzer löschte die App, weil eigene Artikel umständlich waren ([Google Play](https://play.google.com/store/apps/details?id=ch.publisheria.bring&hl=de)); "übersichtlich, eigene Kategorien, Fotos von Lieblingsprodukten" (Ine794, [App Store DE](https://apps.apple.com/DE/app/id325851015)).

**E5. "Zuletzt verwendet" als Rückholbereich, Abhaken ist umkehrbar** (Muss)
* Was: Abgehakte Artikel wandern in "Zuletzt verwendet" und sind mit einem Tipp zurück. Abhaken und Wiederhinzufügen sind dieselbe Geste. Zusätzlich Undo Snackbar nach jedem Abhaken oder Löschen.
* Vorbild: Bring!
* Warum Nutzer es lieben: Das Kachelprinzip macht Stammkäufe trivial (heise); gleichzeitig ist versehentliches Löschen ohne Rückgängig der häufigste Listenfehler (Listonic, OurGroceries, siehe Kapitel 4).

**E6. Echtzeit Teilen im Haushalt mit Live Abhaken und Push** (Muss)
* Was: Beide sehen sofort, was der andere hinzufügt oder in den Wagen legt; Push wie "Anna hat 3 Artikel hinzugefügt" oder "Einkauf erledigt".
* Vorbild: OurGroceries, Apple Erinnerungen, Bring!
* Warum Nutzer es lieben: Sync "nahezu sofort", "has saved our bacon repeatedly" ([App Store US](https://apps.apple.com/us/app/id325851015), Google Play); man kann sich im Laden aufteilen ([MacRumors Forum](https://forums.macrumors.com/threads/ios-17-reminders-app-can-automatically-sort-your-groceries-into-categories.2392127/page-3)); Bring! "besonders für Paare im gemeinsamen Haushalt" (Dennis Le Claire, Google Play).

**E7. Duplikaterkennung und Mengenzusammenführung** (Muss)
* Was: Fügt der Partner "Milch" hinzu, obwohl sie schon draufsteht, erhöht die App sichtbar die Menge oder fragt nach. Gleiches gilt für Rezeptzutaten (siehe Kapitel 5).
* Vorbild: ReciMe (doppelte Zutaten zusammengeführt), Kitchen Stories (fasst Zutaten mehrerer Rezepte zusammen)
* Warum Nutzer es lieben: Fehlende Zusammenführung wird bei OurGroceries, AnyList und Plan to Eat kritisiert; ReciMe wird für Wochenplan und Liste "in einem" gelobt ([App Store US](https://apps.apple.com/us/app/recime-recipes-meal-planner/id1593779280)).

**E8. Favoriten und Basisvorrat mit einem Tipp** (Sollte)
* Was: Stammartikel (Milch, Eier, Brot) als Set; alle auf einmal oder einzeln auf die Liste.
* Vorbild: AnyList (Favoriten), OurGroceries (Pantry Staples)
* Warum Nutzer es lieben: Wird in den Musterauswertungen als einer der stärksten Listenkonzepte genannt; MealPrepPro Nutzer berichten, ein Staples Plan senkt die Einkaufskosten ([justuseapp](https://justuseapp.com/en/app/1249805978/mealpreppro-meal-prep-planner/reviews)).

**E9. Mehrere Listen (Supermarkt, Drogerie, Markt)** (Sollte)
* Vorbild: Bring!, OurGroceries
* Warum Nutzer es lieben: "Ersetzt Papierzettel, getrennte Listen für Supermarkt, Apotheke, Drogerie, Urlaub" (Oberplunzy, [App Store DE](https://apps.apple.com/DE/app/id325851015)).

**E10. Siri, Widget und Apple Watch zum Erfassen und Abhaken** (Kann)
* Vorbild: Apple Erinnerungen, OurGroceries
* Warum Nutzer es lieben: Artikel per Siri sofort erfassen, auf der Watch abhaken ([MacRumors](https://forums.macrumors.com/threads/ios-17-reminders-app-can-automatically-sort-your-groceries-into-categories.2392127/page-3)). Achtung: Widget muss sich ohne App Start aktualisieren (AnyList Kritik).

**E11. Preise und laufende Summe** (Kann)
* Vorbild: Listonic, AnyList, Out of Milk
* Warum Nutzer es lieben: "Preise helfen beim Budget" ([inside digital](https://www.inside-digital.de/news/einkaufslisten-app-listonic-ki-funktion-supermarkt)). Für das Paar nur relevant, wenn gewünscht.

### 2.2 Rezeptbuch inklusive Meal Prep Kategorie

**R1. Import aus Web und Social über das Teilen Menü, mit Korrekturscreen** (Muss)
* Was: Link oder Video aus Safari, Instagram, TikTok, YouTube oder Chefkoch per Teilen an Bunny Basket schicken; Zutaten und Schritte werden extrahiert und vor dem Speichern bearbeitbar angezeigt. Mit LLM Token deutlich bessere Extraktion (auch aus Videocaptions und Fotos von Kochbuchseiten).
* Vorbild: ReciMe (Social Import), Paprika (In App Browser), Samsung Food (Import von jeder Webseite)
* Warum Nutzer es lieben: Rezepte "von vielen Plattformen an einem Ort" ([Google Play](https://play.google.com/store/apps/details?id=com.recime.app)); "die große Mehrheit korrekt" ([WhistleOut](https://www.whistleout.com/CellPhones/Apps/recime-app-review)); "bisher hat sich keine Quelle verweigert" (mosch123, [App Store DE](https://apps.apple.com/DE/app/id1133637674)); AnyList Import liefert "ein voll bearbeitbares Rezept, nicht nur ein PDF" ([Trustpilot](https://www.trustpilot.com/review/www.anylist.com)).

**R2. Online Rezeptquellen durchsuchen und übernehmen** (Muss)
* Was: Neben eigenen Rezepten eine Suche in öffentlichen Rezeptquellen, Treffer mit einem Tipp ins eigene Rezeptbuch oder direkt in den Plan. Gegen das leere Rezeptbuch am Start.
* Vorbild: Samsung Food (240.000+ öffentliche Rezepte mit feinen Filtern), Chefkoch (370.000 Community Rezepte)
* Warum Nutzer es lieben: Chefkoch "riesige Auswahl, Inspirationsquelle für Alltagsküche" ([App Store DE](https://apps.apple.com/DE/app/id478618165)); reiche Inhalte als Einstieg gegen das leere Rezeptbuch (Musterauswertung Rezeptbuch). Samsung Food Nutzer wünschen sich aber ausdrücklich Pläne aus den eigenen Rezepten, also eigene Rezepte immer zuerst zeigen.

**R3. Originalquelle behalten, Anleitung trotzdem lokal speichern** (Muss)
* Vorbild: ReciMe
* Warum Nutzer es lieben: Originallink zum Creator wird gelobt ([App Store US](https://apps.apple.com/us/app/recime-recipes-meal-planner/id1593779280)); Samsung Food wird kritisiert, wenn die Schritte nur extern auf dem Blog stehen.

**R4. Portionen skalieren mit direkter Übergabe an die Liste, Text verstehen** (Muss)
* Was: Portionen ändern, die skalierten Mengen landen so auf der Liste. "zwei Eier" und "eine Prise" werden mitskaliert. Alles metrisch.
* Vorbild: Kitchen Stories (Mengenrechner direkt in die Einkaufsliste), Samsung Food
* Warum Nutzer es lieben: "Zutatenmengen skalieren mit den Portionen" ([Google Play](https://play.google.com/store/apps/details?id=com.foodient.whisk)); Paprika wird kritisiert, wenn ausgeschriebene Zahlen nicht skaliert werden.

**R5. Nährwerte pro Portion automatisch berechnet** (Muss)
* Was: Aus den Zutaten (Produktdatenbank) werden Kalorien und Makros pro Portion berechnet, sichtbar am Rezept und direkt loggbar.
* Vorbild: Samsung Food (Makro Dashboard pro Rezept), FitMenCook (Makros an jedem Rezept)
* Warum Nutzer es lieben: ReciMe Nutzer wünschen ausdrücklich Makros für importierte Rezepte und eine Tracker Anbindung ([App Store US](https://apps.apple.com/us/app/recime-recipes-meal-planner/id1593779280)); YAZIO Nutzer klagen, beim Selberkochen jede Zutat einzeln eintragen zu müssen ([GameStar](https://www.gamestar.de/artikel/kalorienzaehlen-mit-app-yazio-erfahrung,3429765.html)).

**R6. Kochmodus mit Bildschirm an, Schrittfokus, abhakbaren Zutaten und erkannten Timern** (Sollte)
* Vorbild: Paprika (gilt als bester Kochmodus), Kitchen Stories (Timer im Schritt)
* Warum Nutzer es lieben: "Hervorhebung des Kochschritts" ([App Store US](https://apps.apple.com/us/app/-/id1303222868)); "verständliche Schritt für Schritt Anleitungen" ([Google Play](https://play.google.com/store/apps/details?id=com.ajnsnewmedia.kitchenstories&hl=de&gl=DE)); Mealime Freihand Kochmodus wird von Langzeitnutzern gelobt.

**R7. Sammlungen, Tags, Suche und persönliche Notizen** (Muss)
* Vorbild: Chefkoch Kochbuch 4.0, Paprika (Unterkategorien), Crouton (Tags)
* Warum Nutzer es lieben: "Überarbeitetes Kochbuch mit Sammlungen und Notizen" ([appgefahren](https://www.appgefahren.de/?p=319415)); Cookidoo wurde für das Entfernen von Notizen hart kritisiert. Sortierung alphabetisch, "neueste zuerst" und Filter nach Zutat werden bei ReciMe vermisst.

**R8. Meal Prep als Kategorie mit Spezialfunktionen** (Muss)
* Was: Rezepte mit dem Etikett "Prep" bekommen vier Extras: (a) Chargengröße wählen ("für 8 Portionen vorkochen") mit Mengen auf die Liste; (b) Gramm pro Portion bzw. pro Box; (c) Lagerhinweis je Rezept (Kühlschrank Tage, einfrierbar ja oder nein, Auftauhinweis); (d) nach dem Kochen erzeugt die App einen kleinen Vorrat "Prep Portionen" (z. B. 6 Boxen Chili, 4 davon eingefroren), aus dem man in den Plan zieht oder direkt loggt.
* Vorbild: mise ("Double up", Rest am Folgetag), Plan to Eat (Reste einplanen, Gefriervorrat), Eat This Much ("Leftovers Patterns" mit Haltbarkeit pro Rest), Basta und BatchMaster (Lager und Aufwärmtipps pro Gericht)
* Warum Nutzer es lieben: Nutzer schätzen, dass sie wissen, was wann gegessen wird (Musterauswertung Meal Prep); FitMenCook Nutzer vermissen Gramm pro Portion zum Abfüllen in Boxen ([mwm.ai](https://mwm.ai/apps/fitmencook-healthy-recipes/980368562)); fehlende Haltbarkeitsangaben sind laut Bericht eine Lücke fast aller Apps ([Pann Blog](https://www.pann-app.com/blog/mealpreppro-review)).

**R9. Prep Tag und Finish Tag trennen** (Kann)
* Was: Bei Prep Rezepten optional zwei Schrittgruppen: "am Sonntag vorbereiten" und "am Esstag in 10 Minuten fertigstellen".
* Vorbild: 5 Dinners in 1 Hour
* Warum Nutzer es lieben: "Life saver", das Konzept wird "durchweg gelobt" ([App Store](https://apps.apple.com/us/app/-/id1458841713)).

**R10. Zusammengeführte Prep Session über mehrere Rezepte** (Kann)
* Was: Werden zwei oder drei Prep Rezepte für denselben Tag geplant, schlägt die App eine gemeinsame Reihenfolge vor (erst alles Gemüse schneiden, Ofen zuerst). Mit LLM Token einfach generierbar.
* Vorbild: Basta Batchcooking, Jow
* Warum Nutzer es lieben: Getaktete Planung wird gelobt ([meslistesdecourses.fr](https://meslistesdecourses.fr/application-batch-cooking/)); bei MealPrepPro wird das Fehlen ausdrücklich kritisiert. Bewusst nur Kann, weil Meal Prep kein eigener Bereich werden soll.

### 2.3 Essensplan

**P1. Einfache Wochenansicht mit festen Slots** (Muss)
* Was: Sieben Tage, je Mittag und Abend (Frühstück optional einblendbar). Keine Monatsansicht, keine Regeln, kein Generator in der ersten Version. Vorige und nächste Woche per Wisch.
* Vorbild: Mealime (wenige Taps, "without being complicated or expensive"), Cookidoo "Meine Woche"
* Warum Nutzer es lieben: "Cut down meal timing and grocery planning by over half" (Lynne538, [appshunter](https://appshunter.io/ios/app/1079999103/reviews/13)); Wochenplanung und Einkaufsliste "besonders praktisch" ([Google Play](https://play.google.com/store/apps/details?id=com.vorwerk.cookidoo&hl=de&gl=DE)).

**P2. "Für Mittwochmittag einplanen" von überall** (Muss)
* Was: Auf jeder Rezeptseite (eigenes Rezept, Online Treffer, frisch angelegtes Rezept, Prep Portion) ein Knopf "Einplanen", der Tag und Slot abfragt. Im Plan selbst: leeren Slot antippen, Rezept suchen. Verschieben per Drag and Drop.
* Vorbild: Plan to Eat (Rezept in den Kalender ziehen), Cookidoo ("Heute kochen"), Samsung Food ("zum Plan")
* Warum Nutzer es lieben: "Just click and drag your recipe to the calendar and your shopping list is made" (El Rey 214, [justuseapp](https://justuseapp.com/en/app/1215348056/plan-to-eat-meal-planner/reviews)).

**P3. Plan erzeugt die Einkaufsliste mit einem Tipp** (Muss)
* Was: "Zutaten der Woche auf die Liste" (alle geplanten Rezepte eines Zeitraums) und "Zutaten dieses Rezepts auf die Liste". Vor dem Übernehmen eine Vorschau mit Haken, damit Vorhandenes (Salz, Öl) abgewählt werden kann.
* Vorbild: Paprika (ganze Woche auf einmal hinzufügen), Plan to Eat, Eat This Much (überspringt Vorräte)
* Warum Nutzer es lieben: Meistgelobtes Feature aller Planer (Musterauswertung Essensplan); "Nie mehr fehlende Zutaten, weniger Impulskäufe" (Aleet29, justuseapp); Liste "zeigt genau die benötigte Menge und überspringt Vorräte" (senkelly, [App Store UK](https://apps.apple.com/gb/app/eat-this-much-meal-planner/id981637806)).

**P4. Merkliste "Bald kochen" als Zwischenschritt** (Sollte)
* Was: Rezepte unter der Woche sammeln, am Planungsabend auf Tage verteilen.
* Vorbild: Plan to Eat (Recipe Queue), Cookidoo ("Später kochen"), KptnCook (Plan aus Favoriten)
* Warum Nutzer es lieben: Geteilte Queue in der Familie wird gelobt (justuseapp); passt zum Paar, das gemeinsam plant.

**P5. Einzelne Mahlzeit tauschen oder Rest einplanen** (Sollte)
* Was: Slot antippen, "Tauschen" oder "Rest von Montag" bzw. "Prep Portion aus dem Vorrat" wählen.
* Vorbild: mise ("Swap this meal", "Double up"), Plan to Eat (Reste einplanen)
* Warum Nutzer es lieben: Nutzer wollen einen Plan, den sie anpassen statt neu bauen (Musterauswertung Essensplan).

**P6. Wiederverwendbare Wochen oder Menüs** (Kann)
* Vorbild: Paprika (wiederverwendbare Menüs mit einem Tipp)
* Warum Nutzer es lieben: Fortune vergibt Paprika 5/5 für die Liste und lobt die Organisation ([Fortune](https://fortune.com/article/best-meal-planning-apps/)). Als "letzte Woche wiederholen" ohne zusätzliche Einstellungen umsetzen.

**P7. Plan mit Kalorien pro Tag** (Sollte)
* Was: Unter jedem Tag die geplanten Kalorien je Person, berechnet aus R5.
* Vorbild: MealPrepPro (Portionen passend zu Makroziele), Eat This Much
* Warum Nutzer es lieben: "trust that each meal hits all your macros", "Life changing" ([justuseapp](https://justuseapp.com/en/app/1249805978/mealpreppro-meal-prep-planner/reviews)). Nur anzeigen, nicht automatisch optimieren, damit der Plan einfach bleibt.

**P8. Automatischer Planvorschlag** (Kann, bewusst zurückgestellt)
* Vorbild: Eat This Much, KptnCook
* Warum zurückgestellt: Die Nutzer wollen ausdrücklich keine Konfigurierbarkeit. Generatoren funktionieren nur mit vielen Leitplanken (Eat This Much), Zufallsvorschläge "passen nicht" (KptnCook). Wenn überhaupt, später als ein einziger LLM Knopf "Schlag mir 3 Gerichte aus meinem Rezeptbuch vor".

### 2.4 Kalorien Tracker

**K1. Produktdatenbank mit möglichst allen Supermarktprodukten** (Muss)
* Was: Anbindung an eine offene Produktdatenbank wie Open Food Facts (Wunsch der Nutzer) für deutsche Markenprodukte, ergänzt um generische Grundnahrungsmittel. Verifizierte Einträge klar kennzeichnen, eigene Korrekturen lokal speichern.
* Vorbild: MyFitnessPal (größte Datenbank), FDDB (Stärke bei deutschen Markenprodukten)
* Warum Nutzer es lieben: "The database for MFP is beyond anything I've seen anywhere else" ([GummySearch](https://gummysearch.com/tools/best-products/calorie-tracking-app/)); FDDB "es werden alle Daten erfasst die ich tracken möchte" ([Google Play](https://play.google.com/store/apps/details?id=com.fddb&hl=de)). Datenqualität ist zugleich die häufigste Kritik (siehe Kapitel 4).

**K2. Barcode Scanner, immer kostenlos und sofort** (Muss)
* Vorbild: YAZIO, Cronometer (frei), früher MyFitnessPal
* Warum Nutzer es lieben: "Beste Funktion: scannen von Lebensmittel" ([Google Play](https://play.google.com/store/apps/details?id=com.myfitnesspal.android&hl=de)); YAZIO Scanner funktioniert "recht gut" ([GameStar](https://www.gamestar.de/artikel/kalorienzaehlen-mit-app-yazio-erfahrung,3429765.html)) und ist ein Wechselgrund ([GummySearch](https://gummysearch.com/tools/best-products/calorie-tracking-app/)).

**K3. Rezept oder Prep Portion als Logging Einheit** (Muss)
* Was: "Ich habe 1 Portion Linsencurry gegessen" loggt die berechneten Werte aus R5. Auch Bruchteile oder Gramm.
* Vorbild: YAZIO (eigene Rezepte nach Gramm speichern)
* Warum Nutzer es lieben: "Wiederverwendbare eigene Rezepte" ([GameStar](https://www.gamestar.de/artikel/kalorienzaehlen-mit-app-yazio-erfahrung,3429765.html)); laut Bericht die größte Chance für Bunny Basket, weil der Schmerz "jede Zutat einzeln eingeben" bei allen Trackern ungelöst ist.

**K4. Foto und Freitext Schätzung per optionalem LLM, immer editierbar** (Sollte)
* Was: Ist in den Einstellungen ein LLM API Token hinterlegt, erscheinen "Foto" und "Beschreiben" als Logging Wege, und die Produktsuche bietet bei Nulltreffern "Schätzen lassen". Ergebnis immer als Entwurf mit Portion, Öl, Sauce korrigierbar und als "geschätzt" markiert. Ohne Token sind die Knöpfe ausgeblendet.
* Vorbild: Cal AI (Foto Logging), Lifesum (KI Foto Tracking)
* Warum Nutzer es lieben: Einfaches Foto Logging ist Top Lob ([MyNetDiary Scorecard](https://www.mynetdiary.com/diet-app-scorecard-august-2026.html)), "The ai image upgrade is amazing" ([Trustpilot](https://uk.trustpilot.com/review/lifesum.com?page=3)). Akzeptiert nur, wenn danach schnell editierbar (Musterauswertung Kalorien).

**K5. Kalorien Restbudget als zentrale Zahl mit Makro Ringen** (Muss)
* Vorbild: Lose It! (Kalorienbudget), Cal AI (großer Ring plus drei Makro Ringe), YAZIO
* Warum Nutzer es lieben: Wird "sofort verstanden" (Musterauswertung); YAZIO "super übersichtlich" ([App Store DE](https://apps.apple.com/de/app/yazio-ki-kalorien-z%C3%A4hler/id946099227)); Lose It! "gut strukturiert, übersichtlich" ([Google Play](https://play.google.com/store/apps/details?id=com.fitnow.loseit&hl=de)).

**K6. Mahlzeitenstruktur mit Favoriten, Verlauf und "gestern wiederholen"** (Sollte)
* Vorbild: YAZIO (Teilbudgets je Mahlzeit), MyFitnessPal (Vortag kopieren)
* Warum Nutzer es lieben: Spart Zeit; muss aber versehensicher sein, MFP Nutzer verlieren kopierte Mahlzeiten ([Google Play](https://play.google.com/store/apps/details?id=com.myfitnesspal.android&hl=de)).

**K7. Zwei Profile mit eigenen Zielen im selben Haushalt** (Muss)
* Was: Jede Person hat ein eigenes Kalorienziel und Tagebuch; ein gemeinsam gekochtes Gericht wird pro Person mit eigener Portionsgröße geloggt.
* Vorbild: MealPrepPro (Partner Profile, ein Rezept in zwei Portionsgrößen)
* Warum Nutzer es lieben: Partner Funktion "Love it!!" (MealPrepPro, [App Store](https://apps.apple.com/us/app/mealpreppro-planner-recipes/id1249805978)); Eat This Much wird kritisiert, weil Makros nur für eine Person gedacht sind ([Plan to Eat Review](https://plantoeat.com/?p=38866)).

**K8. Ruhiger, schnörkelloser Modus** (Sollte)
* Vorbild: FDDB
* Warum Nutzer es lieben: "Schnörkelfrei, keine unnötige Motivationsgrafik! Danke für ein smartes Werkzeug" ([App Store AT](https://apps.apple.com/at/app/fddb-ki-kalorienz%C3%A4hler-di%C3%A4t/id1105332761)).

**K9. Apple Health Anbindung** (Sollte)
* Vorbild: MyFitnessPal, MealPrepPro, FitMenCook
* Warum Nutzer es lieben: Integrationen werden gelobt ([nextpit](https://www.nextpit.de/die-besten-kalorienzaehler-apps)); Cal AI wird für die fehlende Health Anbindung kritisiert ([Google Play](https://play.google.com/store/apps/details?id=com.viraldevelopment.calai&hl=de)).

**K10. Leichtes Onboarding mit Zielberechnung** (Sollte)
* Vorbild: YAZIO (Ziel, Ist und Wunschgewicht ergibt Budget), Cal AI (poliert)
* Warum Nutzer es lieben: YAZIO "man kann seine persönlichen Vorgaben sehr gut einstellen" ([App Store DE](https://apps.apple.com/de/app/yazio-ki-kalorien-z%C3%A4hler/id946099227)). Kurz halten, keine Paywall am Ende.

**K11. Adaptives Kalorienziel** (Kann)
* Vorbild: MacroFactor
* Warum Nutzer es lieben: "Adaptive TDEE algorithm is worth the cost alone" ([GummySearch](https://gummysearch.com/tools/best-products/calorie-tracking-app/)).

**K12. Dezente Streaks** (Kann)
* Vorbild: Lose It!
* Warum Nutzer es lieben: Streaks und Social Tab motivieren ([App Store](https://apps.apple.com/us/app/-/id297368629)). Nie kostenpflichtig wiederherstellbar wie bei Cal AI.


## 3. Übergreifende Best Practices

**Onboarding** (Muss)
* Ohne Konto sofort loslegen, Konto bzw. Haushalt erst zum Teilen anlegen. Vorbild Listonic ([Hackceleration](https://hackceleration.com/labs/use-case/shared-grocery-list-app)).
* Maximal wenige Fragen: Namen, Kalorienziel je Person (überspringbar), Lieblingssupermarkt für die Sortierung. mise mit 31 Schritten ist das Gegenbeispiel.
* Startinhalt gegen Leere: vorbefüllter Artikelkatalog (Bring!), ein paar Beispielrezepte inklusive Prep Rezept, Online Rezeptsuche direkt sichtbar.
* Kurze geführte Tour beim ersten Öffnen jedes Bereichs, wie Eat This Much und Plan to Eat ([CNN](https://amp.cnn.com/cnn/cnn-underscored/reviews/best-meal-planning-apps), [Fortune](https://fortune.com/article/best-meal-planning-apps/)).

**Haushalt teilen** (Muss)
* Ein Haushalt mit zwei Personen: Liste, Plan, Rezeptbuch und Prep Vorrat gemeinsam; Kalorientagebuch je Person privat. Vorbild AnyList (getrennte Konten, private Listen bleiben privat, [Hackceleration](https://hackceleration.com/labs/use-case/shared-grocery-list-app)).
* Einladen per Link oder QR Code, keine Hürde.
* Teilen ist nie Bezahlfunktion (Bring! Aufstand 2014, [iphone ticker](https://www.iphone-ticker.de/einkaufsliste-bring-baut-um-gemeinsame-listen-ohne-abo-70591)).
* Sichtbar machen, wer was hinzugefügt hat, mit Push "Einkauf erledigt" (Bring!).

**Sync** (Muss)
* Echtzeit, auch für abgehakte Einträge, Notizen und Planänderungen. Paprika (abgehakte Artikel synchronisieren nicht) und KptnCook (Notizen nicht im Account) zeigen, dass Teilsync Vertrauen zerstört.
* Liste aktualisiert sich automatisch, wenn ein Rezept im Plan getauscht oder entfernt wird (MealPrepPro Kritik).
* Konflikte (beide ändern dieselbe Menge) zusammenführen statt still überschreiben.

**Offline** (Muss)
* Offline first: Liste, Rezepte, Plan und Tagebuch funktionieren ohne Netz, Sync danach. Vorbild Paprika ("Offline Nutzung", [App Store US](https://apps.apple.com/us/app/-/id1303222868)) und Listonic (Offline Modus). Cookidoo wird verrissen, weil die Liste im Supermarkt ohne Empfang unbrauchbar ist ([App Store DE](https://apps.apple.com/DE/app/id714004506)).
* Zuletzt genutzte Produkte der Datenbank lokal zwischenspeichern, damit Barcode Scans von Stammprodukten auch offline klappen.

**Paywall Fairness** (Muss, falls je monetarisiert)
* Kernfunktionen bleiben frei: Barcode, Teilen, Liste, Plan, Rezeptimport. Die meistgehasste Änderung im ganzen Feld ist der MFP Barcode hinter Premium ([unstar.app](https://unstar.app/blog/is-myfitnesspal-premium-worth-it-paywall-app-reviews-2026)).
* Wenn überhaupt Bezahlung, dann Einmalkauf oder Haushaltsabo für beide Personen. Vorbilder OurGroceries (einmalig, "war es wert", Micky.Lea, App Store DE), Paprika ("kaufen einmal, besitzen für immer"), FitMenCook (5,99 USD pro Jahr, 4,9 Sterne).
* Keine Werbung, keine Tracker. Das LLM läuft über den eigenen Token der Nutzer, daher entstehen keine laufenden KI Kosten für die App und kein Grund für ein KI Abo.

**Export** (Muss)
* Vollständiger Export von Rezepten, Plänen und Tagebuch (JSON und PDF, Liste als Text). Mealimes Abschaltung ohne Export ist laut Bericht "das Negativbeispiel des Jahres"; AnyList wird für fehlenden Text/CSV Export kritisiert ([Trustpilot](https://www.trustpilot.com/review/www.anylist.com)).
* Import aus anderen Apps (Paprika Dateiformat, Text) senkt die Wechselhürde für heimatlose Mealime Nutzer.

**Design** (Muss)
* Ruhig, freundlich, bildstark: Bring! Icons, Kitchen Stories Bildsprache und Typografie ("angenehmes Design und Typografie", [Google Play](https://play.google.com/store/apps/details?id=com.ajnsnewmedia.kitchenstories&hl=de&gl=DE)), Lifesum als "schönste App im Feld" ([nextpit](https://www.nextpit.de/die-besten-kalorienzaehler-apps)), KptnCook "the most gorgeous app ever".
* Wenige Taps für die Kernaktionen: Artikel hinzufügen, Rezept einplanen, Portion loggen jeweils in maximal zwei bis drei Taps. Das MFP Redesign 2026 wurde abgestraft, weil einfache Aufgaben plötzlich 4 bis 5 statt 1 bis 2 Klicks brauchten.
* Undo überall, wo gelöscht oder abgehakt wird.
* Bedienelemente nach Updates nicht verschieben (Bring! Kritik); neue Abläufe nur mit Opt in.
* Hohe Performance: Lifesum wird gelobt, weil MFP und Lose It "lag like a syrup coated bluewhale" ([GummySearch](https://gummysearch.com/tools/best-products/calorie-tracking-app/)).
* Deutsch, metrisch, deutsche Supermarktabteilungen als Standard.

**LLM Einstellungen** (Sollte)
* Ein Feld "LLM API Token" in den Einstellungen, Token sicher im Schlüsselbund, Testknopf "Verbindung prüfen". Alle KI Funktionen sind Zusatzwege, nie Pflicht, und klar als Schätzung markiert. Listonic zeigt, wie es nicht geht: "KI wird überall reingedrückt, auch bei zahlenden Nutzern" ([Google Play](https://play.google.com/store/apps/details?id=com.l)).


## 4. Vermeiden

Die häufigsten Fehler aus allen fünf Berichten, nach Relevanz für Bunny Basket sortiert.

1. **Versehentliches Löschen oder Abhaken ohne Undo.** Listonic (Wischen zur Mengenänderung löscht), OurGroceries (Tipp hakt versehentlich ab), MyFitnessPal (kopierte Mahlzeiten verschwinden).
2. **Sync Fehler und Datenverlust.** Out of Milk (Liste kommt beim Partner nicht an), Paprika (abgehakte Artikel synchronisieren nicht), Lifesum ("all recently logged items are gone"), MealPrepPro (Partner Accounts synchronisieren nicht).
3. **Starre Kategorien und umständliche eigene Artikel.** Bring! (keine eigenen Kategorien), Out of Milk (gelöschte Kategorien kehren zurück), Apple Erinnerungen (Tofu bei Milchprodukten).
4. **Rezeptzutaten nicht zusammengeführt.** OurGroceries (zweimal halbe Zwiebel), Plan to Eat ("olive oil" und "EVOO" doppelt), AnyList (Zutaten zweier Rezepte doppelt).
5. **Basisfunktionen hinter Paywall.** MyFitnessPal und Lose It! (Barcode nur Premium), KptnCook (Wochenplaner nur Premium), Bring! 2014 (Teilen im Abo).
6. **Hard Paywall nach langem Onboarding, Abo Dark Patterns.** Cal AI ("fake discount pages"), mise (31 Schritte, dann Paywall), MealPrepPro (321 Ein Stern Reviews), ReciMe (Abbuchung trotz Kündigung).
7. **Schlechte Datenqualität ohne Kennzeichnung.** MyFitnessPal (Crowdsourcing Duplikate), Lose It! ("Nährwerte auch einfachster Lebensmittel wie Nüsse stimmen nicht"), FDDB (Korrekturen monatelang liegen), MealPrepPro (525 statt 918 kcal).
8. **Ungenaue KI ohne Korrekturweg.** Cal AI (versteckte Öle und Saucen, KI lernt nicht aus Korrekturen), Lose It! Snap It (falsch erkannte Speisen).
9. **Überladung mit Fremdfunktionen und aufgedrängter KI.** Bring! (Inspiration und Angebote auch mit Premium nicht abschaltbar), Listonic (KI überall), Lifesum ("teils etwas überladen").
10. **Zu konfigurierbare oder unpassende Planer.** Eat This Much (viele Konfigurationsebenen, Auto Plan muss stark nachbearbeitet werden), KptnCook ("Überraschungsrezepte passen nicht", Kalender dupliziert Wochen).
11. **Einkaufsliste nur online.** Cookidoo (im Supermarkt ohne Empfang unbrauchbar).
12. **Kein Export, Lock in.** Mealime (Abschaltung ohne Export), AnyList (kein Text/CSV Export).
13. **Werbung, getarnte Werbung und Tracking.** OurGroceries (Anzeige als "jemand aus deinem Haushalt hat das hinzugefügt"), Chefkoch (nicht überspringbare Werbung nach jedem Seitenwechsel).
14. **Redesigns, die Taps erhöhen oder Funktionen streichen.** MyFitnessPal 2026, Bring! (Suche wanderte nach unten), Cookidoo (Notizen gestrichen).
15. **Einheitenchaos und unrealistische Chargen.** MealPrepPro ("0.6 oz arugula", Portionen zu groß für den Ofen), Plan to Eat (metrische Mengen skalieren nicht).
16. **Unplausible Bewertungen.** YAZIO Ampel (Light Bier dreimal grün). Lieber keine Ampel als eine willkürliche.
17. **Anleitung nur extern verlinkt.** Samsung Food (Schritte öffnen den Originalblog).


## 5. Verschmelzungschancen

Das ist der eigentliche Vorsprung von Bunny Basket: Laut Kalorienbericht ist die Verbindung Plan, Liste, Tracking "bei keinem Anbieter wirklich nahtlos".

1. **Rezept, Plan, Liste, Tracking als durchgehende Kette.** Rezept finden oder importieren (R1, R2), "für Mittwochmittag einplanen" (P2), Zutaten der Woche auf die Liste (P3), nach Ladenweg einkaufen (E3), am Mittwoch im Plan auf "Gegessen" tippen, und die Portion landet im Tagebuch beider Personen mit ihrer jeweiligen Portionsgröße (K3, K7).
2. **Zutaten intelligent zusammenführen.** Rezeptzutaten werden beim Übernehmen auf Katalogartikel gemappt ("2 Zwiebeln" wird Kachel "Zwiebeln" mit Menge 2), gleiche Artikel aus mehreren Rezepten addiert, Einheiten normalisiert (zweimal halbe Zwiebel ergibt 1 Zwiebel, 200 g plus 0,3 kg ergibt 500 g), Synonyme erkannt (Olivenöl und natives Olivenöl). Damit landen Rezeptzutaten automatisch in der richtigen Supermarktabteilung. Unter dem Listeneintrag steht klein, für welches Rezept er gebraucht wird.
3. **Vorschau statt Blindübernahme.** Beim Übertragen auf die Liste sind Basisvorräte (Salz, Pfeffer, Öl) vorab abgewählt, alles andere angehakt. Das löst die Kritik an zu langen Listen (Eat This Much) ohne eine komplexe Vorratsverwaltung.
4. **Liste reagiert auf Planänderungen.** Wird ein Rezept aus dem Plan entfernt oder getauscht, fragt die App, ob die zugehörigen, noch nicht gekauften Zutaten von der Liste sollen (MealPrepPro Kritik).
5. **Meal Prep Portionen als Brücke zwischen allen Bereichen.** Prep Rezept mit Chargengröße planen, Zutaten für 8 Portionen auf die Liste, nach dem Kochen entstehen 8 Portionen im Prep Vorrat mit Haltbarkeitsdatum (Kühlschrank) oder Einfrierdatum. Diese Portionen lassen sich in freie Slots ziehen und mit einem Tipp loggen, die Nährwerte pro Portion sind bekannt. Hinweis kurz vor Ablauf ("Noch 2 Boxen Chili, bis Donnerstag essen").
6. **Reste als Ein Tipp Aktion.** "Doppelt kochen" bei einem Abendessen erzeugt automatisch einen Rest im Slot "Mittag am Folgetag" (mise Prinzip) und loggt ihn dort mit denselben Werten.
7. **Barcode Scan doppelt nutzen.** Derselbe Scanner fügt im Tracker ein Produkt zum Tagebuch hinzu und in der Liste einen Artikel (mit Produktname und Marke als Notiz). Gescannte Produkte können als Zutat in eigenen Rezepten verwendet werden, wodurch die Nährwertberechnung präziser wird.
8. **Nährwerte fließen in den Plan.** Geplante Tageskalorien pro Person stehen unter jedem Tag (P7). Damit sieht das Paar schon beim Planen, ob die Woche zu den Zielen passt, ohne einen Generator konfigurieren zu müssen.
9. **LLM als gemeinsamer Helfer für alle Bereiche (nur mit Token).** Rezept aus Foto oder Video extrahieren (Rezeptbuch), Kalorien einer Speise aus Foto schätzen (Tracker), unbekanntes Produkt schätzen (Tracker), Zutaten auf Katalogartikel mappen (Liste), gemeinsame Prep Reihenfolge vorschlagen (Meal Prep). Überall gilt: Ergebnis als Entwurf, editierbar, als Schätzung markiert.
10. **Einkauf erledigt schließt den Kreis.** Wenn die Liste abgearbeitet ist, zeigt die App die geplanten Gerichte der kommenden Tage mit Kochmodus Knopf, so wie Cookidoo "Heute kochen" anbietet.


## 6. Screenshot Referenzen

Hinweis: Alle URLs stammen aus den Berichten. Die Bilder konnten in der Recherche nicht heruntergeladen und daher nicht angesehen werden; welcher Screen genau zu sehen ist, ist außer bei Mealime (sprechende Dateinamen) nicht geprüft. Bei Google Play URLs liefert `=w1080` statt `=w526-h296` bzw. `=h1200` statt `=h200` eine größere Version.

**Einkaufsliste**
* E1 Katalog mit Icon Kacheln, E5 Zuletzt verwendet (Bring!):
  * https://play-lh.googleusercontent.com/yBt9USlpQvLqOfM8yFCYd461lV3PS8x58Ii3bRqtZkFzdzkf91JixmSVIypfQgP-2_Kv94Kn4pFUBLvMuc2jpyQ=w526-h296
  * https://play-lh.googleusercontent.com/pWqU3Wg_ogCLL7fONygNxYqP-8M-z208Lp_FMxKcHqUSz-KCYR706khbUShVxtAKtS70alyCid3pt2h6r-zOhUY=w526-h296
* E2 Schnelleingabe, E3 Gangreihenfolge (AnyList):
  * https://play-lh.googleusercontent.com/9-_kptRWyG3fpKfPBbwd_3X-eb9b7Ylyl4lA_VQa6uJ8QbxdY35VaDhGsa_BdQEOtrx02Nl19RuzuFjU8qgukw=w526-h296
  * https://play-lh.googleusercontent.com/A1iqMTdKremhhDKhDby178LtQrUjVQ3WOedRBk9wPBhj1JohfcwTjl24afOOTz4fSJw70BB2T78b03t_tndO-A=w526-h296
* E3 Laufweg Sortierung (Listonic): https://play-lh.googleusercontent.com/273I1pHVo6Dtaclhj6kNGQggXe4jCWjIRLV-xpKOnbmcToi2iNivVJTiZDIejA8E8ssGskj827BmUn4JekGPLq8=w526-h296
* E6 Echtzeit Teilen, Einfachheit (OurGroceries): https://play-lh.googleusercontent.com/X3wPGqAwzysvOG-kRMoJf7oB5WmI10XmH_utweTLGt6_x8eRg6O6zv-7P0TAtFgDAAr2-4ypKBsRy22fYD80OJM=w526-h296
* E3 nach Abteilungen sortierte Liste (Mealime, Dateiname "organized_grocery_list"): https://is1-ssl.mzstatic.com/image/thumb/Purple115/v4/9b/5d/c5/9b5dc5e7-0092-446d-dbfc-ec0337cead21/eb63df77-0a26-453e-9621-cc33ad487d5e_organized_grocery_list_6.5.jpg/471x1024.webp

**Rezeptbuch und Meal Prep**
* R1 Social Import mit Korrekturscreen (ReciMe):
  * https://play-lh.googleusercontent.com/wJUfGVapfOtujHmksyqtthdojPYOEEVLe77AQyMoLtpjtl0aIrKJRZmXpoRzH8TaVzZ7bR4Cri2NPbwSM-lTruA=w526-h296
  * https://play-lh.googleusercontent.com/aWQF5L-rQBcv23Erc8J2cjNSsWInZ6s-kABWO3zLCQpNbmwRk6LyW7bNyKnQju5uSda5XVCJUzPQGb3HZcpjGQ=w526-h296
* R1 In App Browser Import, R6 Kochmodus (Paprika):
  * https://play-lh.googleusercontent.com/LA3rjoWAHmHvnKD6mw_dDdhQdN9kaOVSEj7rJpwYQ9bjB9I4QwMV1R-p3K_JPAJ-lqgswu8Oe7hjwb_uJIq0Xg=w526-h296
  * https://play-lh.googleusercontent.com/O725gpkG7RmNRJsmnv2T014nTw-ZJOb08F71OkdiwNKBnp6lKYKXoqxu06iA-lwZK6A0g0fNpnMN1OIDZfqEeYI=w526-h296
* R2 Online Rezeptsuche, R5 Makros pro Rezept (Samsung Food): https://play-lh.googleusercontent.com/sWUDgpMrvrVWSz08QidUlmoHdDAa_aK6-kHsp2HLAe95Tf6_OK-dUozoou7iia9UE5UBIZDJUbFURGBjmWU4tg=w526-h296
* R4 Mengenrechner, R6 Schrittmodus, Design Referenz (Kitchen Stories):
  * https://play-lh.googleusercontent.com/zHTWL8zFXI36ELgfxZKUWgsEQSoPcB5vuUzOa4aYKcPfBbC8jUM81LMy3TS2cflUnBhLf4FvDWyc6SeGwyfu0Co=w526-h296
  * https://play-lh.googleusercontent.com/lAScYpxwTW4jvN950lPjQ8OphaI2lHDjL-8gpqXrLU97bO6zQVMld75fz6HR9Q5eTzs6-3omginYCcFwgYSqZw=w526-h296
* R7 Kochbuch mit Sammlungen (Chefkoch): https://play-lh.googleusercontent.com/1DNw8GEHLL4IeteqQiIUsL2ve-cw7F1f3UpazgUOsL3IK0jRVKOxy2T3DWTBuPLpyFWMri5HG9_FKPfnX9WI=w526-h296
* R8 Bulk Rezepte mit Makros (FitMenCook): https://is1-ssl.mzstatic.com/image/thumb/PurpleSource211/v4/a4/7c/b1/a47cb1d4-0455-e568-6549-1acbc4030ea1/Screen_1.jpg/471x1024.webp
* R8 Resteplanung, K7 Partner Portionen (MealPrepPro):
  * https://is1-ssl.mzstatic.com/image/thumb/PurpleSource221/v4/ee/28/24/ee282484-1bbf-beed-7395-94a245db0a51/V2_1__U2014_6.9_U0022.jpg/471x1024.webp
  * https://is1-ssl.mzstatic.com/image/thumb/PurpleSource221/v4/b1/b2/fe/b1b2fec3-1fc5-add0-00fa-5deac69fa1d4/2__U2014_6.9_U0022.png/471x1024.webp
* R8 Leftovers Patterns (Eat This Much): https://is1-ssl.mzstatic.com/image/thumb/PurpleSource122/v4/99/22/07/992207d7-33af-23a4-85e8-017c397119d7/24925dde-0409-4e44-a22a-6e241aa7add5_iPhone_11_Pro_Max_-_1.jpg/471x1024.webp

**Essensplan**
* P1 Einfacher Wochenplan (Mealime, Dateiname "simple_meal_planner"): https://is1-ssl.mzstatic.com/image/thumb/Purple125/v4/cb/e2/5f/cbe25fa9-492f-4731-5145-c03135ad215b/2030d398-74f2-4bf5-8ead-530f0df70de8_simple_meal_planner_6.5.jpg/471x1024.webp
* P2 Rezept in Tagesslot, P3 Plan zur Liste (Samsung Food Planer):
  * https://lh3.googleusercontent.com/j-1ixGwKkDGpGGTrWBc4MCwAJTpW9HLFTN6GcEje63eGiegeuBVlgrTOL9y1qAJtRW4uHnB7bL7_hJwvFpm4H8Q26OvJXLCjSe5q=h200
  * https://lh3.googleusercontent.com/zBRgDmxMz1dgKQjIhvagUc_DVEK2gFuYeqOBPGOz3fzwpCTasqH3WScZXVDnWKRGi5follGRGOTFK7rp0L0zUfUnMh7SwkXz4f87=h200
* P5 Tageskarten mit Tauschen und Double up (mise):
  * https://media.screensdesign.com/ss-256/4297d4a2fa234adf869c59573bd6e630.webp
  * https://media.screensdesign.com/ss-256/735d4ca241834eeeb5b5e68c9b909089.webp
* R6 Freihand Kochmodus aus dem Plan (Mealime, Dateiname "handsfree"): https://is1-ssl.mzstatic.com/image/thumb/Purple125/v4/1e/ba/32/1eba3246-d72a-e85d-1cef-f0ec6b8823b9/e3b4cf3f-c999-45c6-b9bd-a7afee968ec9_handsfree_6.5.jpg/471x1024.webp

**Kalorien Tracker**
* K4 Foto Logging, K5 Kalorienring mit Makro Ringen (Cal AI):
  * https://play-lh.googleusercontent.com/ZYaQRYe_e5UHimlG2tMiwQ9Ul9FMTgZ9xolqQOauleJeVysBHeBMuoe_nkocG2jH5zusTNPBsqYiqkTEXzsALw=w526-h296
  * https://play-lh.googleusercontent.com/pkCGrucQ0enwYG3mN4TH6VQBWfHoazIlZT4giS4dViGotUoJf1awF6KgSmKAzhP7U_SijszmsyznwQHrL9-htiE=w526-h296
* K2 Barcode Scan, K6 Mahlzeiten mit Teilbudgets (YAZIO):
  * https://play-lh.googleusercontent.com/5VHUSB_Z8gOqJKOX9esybYJ8sYZFK8flPWl1Q7tGr0azKeQhOKCoFYqHhYgwXgeNOL1ERRlyuQ7jeLGNXOCA=w526-h296
  * https://play-lh.googleusercontent.com/BFYKiv-33NCMvbEPx2hLEWaHzEsBWetYU6-rjGETWUqI_LCt2SKQlvS5SvRjffAxwsIBO2tL4xWEcMCx46Uq=w526-h296
* K5 Kalorienbudget, K12 Streaks (Lose It!): https://play-lh.googleusercontent.com/wMDRfzBHUWDnsl8WX5S5GLnyR4NzZd3X8CUt20FgSoa6MsoQvuttYQVDrpW5EJ1fP-PfQwdh0IoSupNy5Gl0=w526-h296
* K8 Ruhiger Modus, K1 DACH Datenbank (FDDB): https://play-lh.googleusercontent.com/SqEc2KuDqcwbdpNaWcZOzl3ZTLa8Vay0dTLgzm5iuk_yHNgdo-fOiEDKs_WUAZ4K3WoRQXQXRGA4BHxXeyns=w526-h296
* K1 Datenbanksuche (MyFitnessPal): https://play-lh.googleusercontent.com/r191UbgdtjEAXmTrvgrJSg2gT9GC4CusEEtEKt8tFlq6zxZWlaMM7gK74fRQ2nUJN4NAOV8ad82s2ys6MpvHZl0=w526-h296
* Design Referenz (Lifesum): https://play-lh.googleusercontent.com/ZcxT3Uuy3YNmBmtIbrREkfGMh4OGFDgl8QJyK8zYeMrMJtoqUGkZS8vWzOMJCqOkoKuO4zWHcb_LJxXLfqjIlg=w526-h296
