# KI-Agenten verbinden (MCP)

Claude und andere KI-Agenten können Bunny Basket über das [Model Context Protocol](https://modelcontextprotocol.io) bedienen: Rezepte suchen und anlegen, die Woche planen, die Einkaufsliste füllen und das Tagebuch führen. Ein verbundener Agent kann eure Rezepte, den Wochenplan und die Einkaufsliste sowie dein Tagebuch, dein Profil, deine Ziele und deine App-Einstellungen lesen und ändern, aber keinen KI-Schlüssel. Er handelt als du, mit denselben Regeln wie die App.

Adresse: `https://bunny-basket.hosting.home.mxgi.io/mcp` (Streamable HTTP, zustandslos). In der App unter Einstellungen → KI-Agenten verbinden (MCP).

## Verbinden

**Mit Anmeldung (OAuth).** Agenten, die OAuth für MCP können, finden die Anmeldung selbst: `/mcp` antwortet ohne Token mit `401` und einem `WWW-Authenticate` Header, der auf die Metadaten unter `/.well-known/oauth-protected-resource/mcp` zeigt ([RFC 9728](https://www.rfc-editor.org/rfc/rfc9728)). Angemeldet wird bei Logto, wie in der App.

- Claude (Web und App): Einstellungen → Konnektoren → Eigenen Konnektor hinzufügen, Adresse einfügen, verbinden und bei Bunny Basket anmelden.
- Claude Code: `claude mcp add --transport http bunny-basket https://bunny-basket.hosting.home.mxgi.io/mcp`, dann `/mcp` → Anmelden.

Getrennt wird im Agenten.

**Mit Token.** Für Agenten ohne OAuth: In der App unter Einstellungen → KI-Agenten verbinden einen MCP-Token erzeugen (`bbm_…`, wird nur einmal angezeigt) und als Header mitschicken:

```sh
claude mcp add --transport http bunny-basket https://bunny-basket.hosting.home.mxgi.io/mcp \
  --header "Authorization: Bearer bbm_…"
```

Ein neuer Token ersetzt den alten, „MCP-Token ausschalten“ löscht ihn, ebenso das Löschen des Kontos. Der Server speichert nur einen Hash.

**Getrennt von der API.** Der MCP-Token öffnet nur `/mcp`, der Listen-Token (`bb_…`, [API](api.md)) nur `/api/v1`. Logto-Tokens für MCP haben eine eigene Audience (`MCP_RESOURCE`) und gelten nicht für `/api`, Tokens der App nicht für `/mcp`.

## Tools

R = nur lesen, ! = löscht oder überschreibt etwas.

| Bereich | Tool | |
| --- | --- | --- |
| Rezepte | `search_recipes` | Suchen nach Name, Kategorie, Favoriten, R |
| | `get_recipe` | Ganzes Rezept mit Zutaten, Schritten und Nährwerten pro Portion, R |
| | `create_recipe`, `update_recipe` | Anlegen, ändern (nicht genannte Felder bleiben) |
| | `delete_recipe` | Löschen, ! |
| | `set_recipe_favorite`, `mark_recipe_cooked` | Favorit, gekocht |
| | `import_recipe_from_link` | Rezept von einer Webseite übernehmen |
| | `discover_chefkoch_recipes`, `import_chefkoch_recipe` | Chefkoch entdecken (R) und übernehmen |
| | `set_recipe_image`, `remove_recipe_image` | Bild aus https Link oder Base64 setzen, entfernen, ! |
| Wochenplan | `get_week_plan` | Woche mit Kalorien pro Portion, R |
| | `plan_recipe` | Einplanen, setzt die Zutaten wie die App auf die Liste. Ersetzt, was in dieser Mahlzeit geplant war, und gibt es als `replaced` zurück, ! |
| | `update_plan_entry` | Ändern oder verschieben (auf eine belegte Mahlzeit wird abgelehnt) |
| | `remove_plan_entry` | Entfernen, ! |
| | `add_plan_to_list` | Zutaten der Woche auf die Liste |
| Einkaufsliste | `get_shopping_list` | Nach Laufweg sortiert, R |
| | `add_to_list`, `update_list_item`, `tick_list_item` | Hinzufügen (Mengen werden addiert), ändern, abhaken |
| | `add_recipe_to_list` | Zutaten eines Rezepts |
| | `remove_list_item`, `clear_list` | Entfernen, ! |
| | `finish_shopping` | Einkauf abschließen, lernt den Laufweg, ! |
| Essen | `search_foods`, `find_food_by_barcode` | Lebensmittel und Produkte (BLS, Open Food Facts, eigene), R |
| | `create_own_food`, `update_own_food` | Eigene Produkte |
| | `list_meals` | Mahlzeiten, R |
| | `create_meal`, `update_meal`, `delete_meal` | Mahlzeiten anlegen, ändern, löschen (!) |
| Tagebuch | `get_diary_day` | Ein Tag mit Summen und Ziel, R |
| | `log_food`, `log_recipe`, `log_meal`, `log_estimate` | Lebensmittel, Rezept, Mahlzeit oder Schätzung loggen |
| | `update_diary_entry`, `remove_diary_entry` | Ändern, entfernen (!) |
| Profil | `get_profile`, `update_profile` | Name, Kalorienziel, Makros, Körperdaten |
| Haushalt | `get_household` | Mitglieder, Supermarkt und Laufweg, R |
| | `update_household_settings` | Supermarkt und Laufweg |
| | `create_invite_code` | Einladungscode |
| Einstellungen | `get_settings` | Darstellung, Hasen Momente, Vorschläge, Erinnerungen, wer Fotos liest, und ob für Buddy und Fotos ein KI-Schlüssel gespeichert ist (mit Anbieter), R |
| | `update_settings` | Darstellung, Hasen Momente, Vorschläge, Erinnerungen und wer Fotos liest. Kommt mit dem nächsten Sync auf alle Handys der Person |

Fehler kommen als Text, mit dem der Agent weiterarbeiten kann („No recipe with id …“, „Not a real date“). Getränke und Wasser lassen sich nicht loggen, dafür gibt es [Bunny Sip](https://github.com/MaxGierlachowski/bunny-sip). Tools geben Ansichten zurück, nie rohe Datensätze oder ganze Tabellen.

## Was fehlt

Verglichen mit jedem Screen der App:

| In der App | Warum nicht per MCP |
| --- | --- |
| Konto löschen, anderem Haushalt beitreten | Absichtlich nicht: zu folgenreich für einen Agenten |
| Buddy, Foto schätzen, Etikett lesen | Laufen mit dem KI-Schlüssel der Person oder auf dem Handy. Der Agent ist selbst eine KI: er kann schätzen und `log_estimate` nutzen |
| Buddys Verlauf | Gehört nur der Person in der App. Ein Agent liest und ändert ihn nicht |
| KI-Schlüssel, Anbieter und Adresse | Absichtlich nicht: Ein Agent kann einen Schlüssel weder lesen noch setzen oder entfernen und Anbieter oder Adresse nicht ändern. `get_settings` zeigt nur, ob ein Schlüssel gespeichert ist und bei welchem Anbieter |
| Kochmodus, Teilen, Scanner, Onboarding, Demo | Reine Bedienung am Handy, die Daten dahinter gibt es als Tools |
| API- und MCP-Token, Support Chat, Feedback, Updates | Verwaltung der App selbst |
| Synchronisierung | Passiert von selbst: Änderungen über MCP kommen über `/api/sync` auf alle Geräte |

Health Connect und Apple Health, die Berechtigungen des Handys und die Zustimmung zu Nutzungsdaten gehören zum Gerät, nicht zum Konto, und sind daher nicht über MCP erreichbar. Den KI-Schlüssel speichert der Server verschlüsselt mit dem Konto; kein Tool kann ihn lesen.

## Rezeptbilder

`set_recipe_image` nimmt einen öffentlichen https Link oder Base64. Erlaubt sind JPEG, PNG und WebP bis 4 MB, geprüft an den echten Bytes. Pro Haushalt höchstens 200 MB Bilder zusammen; das aktuelle Bild eines Rezepts zählt beim Ersetzen nicht mit. Links werden bei jeder Weiterleitung gegen private Adressen geprüft. Bei JPEG werden Metadaten (EXIF, Ort) entfernt.

Die Bilder liegen in der Datenbank unter `DATA_DIR` und sind unter `/images/<32 zufällige Zeichen>.<endung>` ohne Anmeldung abrufbar, damit die App sie wie andere Rezeptbilder laden kann. Wer den Link nicht kennt, findet sie nicht. Sie werden gelöscht, wenn das Bild ersetzt oder das Rezept gelöscht wird oder das letzte Mitglied den Haushalt löscht.

## Grenzen

240 Anfragen pro Minute und Konto, 60 Fehlversuche pro Minute und Adresse, wie bei der API. Anfragen bis 8 MB. Browser-Anfragen mit fremdem `Origin` werden abgelehnt (403).

## Selbst betreiben

| Variable | Standard | |
| --- | --- | --- |
| `PUBLIC_URL` | `https://bunny-basket.hosting.home.mxgi.io` | Öffentliche Adresse, für Bildlinks und die MCP-Adresse |
| `MCP_RESOURCE` | `PUBLIC_URL` + `/mcp` | API Ressource in Logto für MCP, muss genau der MCP-Adresse entsprechen und sich von `API_RESOURCE` unterscheiden |
| `MCP_SCOPES` | `bunny-basket` | Berechtigung(en) dieser Ressource, die Agenten anfragen sollen |
| `TRUSTED_ORIGINS` | | Weitere erlaubte Browser-Origins |

In Logto (ab v1.43 für dynamische Clients):

1. API Ressource mit dem Identifier `https://<dein-server>/mcp` anlegen (genau die Adresse, ohne `/` am Ende) und eine Berechtigung `bunny-basket` hinzufügen.
2. Unter Applications → Third-party apps eine „Dynamic app“ anlegen und ihr diese Berechtigung sowie `openid` und `offline_access` geben. Damit können Agenten sich per [Client ID Metadata Document](https://modelcontextprotocol.io/specification/latest/basic/authorization) anmelden.
3. Prüfen: `curl https://<logto>/oidc/.well-known/openid-configuration` sollte `client_id_metadata_document_supported: true` und `none` unter `token_endpoint_auth_methods_supported` zeigen. Ist `SSRF_PROTECTION_DISABLED` oder `SSRF_ALLOWED_ADDRESSES` gesetzt, schaltet Logto das ab.

Agenten, die nur dynamische Registrierung (DCR) können, kennt Logto nicht. Für sie gibt es den MCP-Token oder eine fest angelegte Third-party App, deren Client ID man im Agenten einträgt.
