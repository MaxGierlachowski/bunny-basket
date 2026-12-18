# Bunny Basket 🐰🧺

Rezeptbuch, Wochenplan, Einkaufsliste nach Laufweg und Kalorien Tracker in einer App, für einen Haushalt in Österreich. Schwester App von Bunny Sip, gleicher Stack.

| Ordner | Inhalt |
| --- | --- |
| `app/` | Expo App (SDK 58, Expo Router) |
| `shared/` | Gemeinsame Logik für App und Server (Nährwerte, Laufwege, Einkaufsliste) |
| `server/` | API (Hono, Node 24, SQLite, Better Auth), Deployment über Dokploy |
| `docs/` | Best Practices, UX Konzept, Erweiterung (Buddy, Backend, Health), Laufwege Österreich |

Das Design liegt in Doop (Canvas „Bunny Busket“, Seiten feature/mvp-app und feature/mvp-app · Dunkel).

## Entwickeln

```bash
cd app && npm install && npm start       # App
cd server && npm install && npm run dev  # API auf :8787
```
