# Öffentliche API (Einkaufsliste)

Für eigene Skripte, z.B. einen Abgleich mit Bring oder Google Keep. Den Token erzeugst du in der App unter Einstellungen → API. Er gehört zu deinem Konto und gilt für die Liste deines Haushalts. Ein neuer Token ersetzt den alten, "API ausschalten" löscht ihn.

Alle Anfragen brauchen `Authorization: Bearer bb_…`. Für KI-Agenten gibt es [MCP](mcp.md) mit eigenem Token, der Listen-Token gilt dort nicht.

## Lesen

```sh
curl -H "Authorization: Bearer $TOKEN" https://bunny-basket.hosting.home.mxgi.io/api/v1/list
```

```json
{ "items": [{ "id": "milch", "name": "Milch", "note": "2 Liter", "done": false, "updatedAt": "2026-12-21T18:00:00.000Z" }] }
```

Offene Einträge zuerst, dann die abgehakten. Gelöschte kommen nicht mit.

## Schreiben

```sh
curl -X POST -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{ "items": [{ "name": "Milch", "note": "2 Liter" }, { "name": "Brot", "done": true }, { "name": "Senf", "deleted": true }] }' \
  https://bunny-basket.hosting.home.mxgi.io/api/v1/list
```

Jeder Eintrag wird über `id` gefunden, sonst über den Namen (Groß/Klein und Umlaute egal). Was es nicht gibt, wird angelegt und bekommt seine Abteilung im Supermarkt automatisch.

| Feld | |
| --- | --- |
| `name` | Neu anlegen oder finden (max. 80 Zeichen) |
| `id` | Einen bestimmten Eintrag ändern |
| `note` | Notiz wie "2 Liter" (Bring: Spezifikation). `""` löscht sie |
| `done` | Abhaken (`true`) oder wieder offen (`false`) |
| `deleted` | Entfernen |

Höchstens 500 Einträge pro Anfrage. Die Antwort ist die ganze Liste wie bei GET. Limit: 240 Anfragen pro Minute.
