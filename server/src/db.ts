import { chmodSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'

export type Db = DatabaseSync

/** Opens the SQLite database in DATA_DIR (":memory:" in tests). Better Auth adds its own tables. */
export function openDb(dataDir = process.env.DATA_DIR ?? './data') {
  let file = ':memory:'
  if (dataDir !== ':memory:') {
    mkdirSync(dataDir, { recursive: true, mode: 0o700 })
    file = join(dataDir, 'bunny-basket.db')
  }
  const db = new DatabaseSync(file)
  if (file !== ':memory:') chmodSync(file, 0o600)
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;
    PRAGMA busy_timeout = 5000;

    -- Households share recipes, plan and shopping list. Diaries stay per person.
    CREATE TABLE IF NOT EXISTS households (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      store TEXT NOT NULL DEFAULT 'billa',
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS household_members (
      household_id TEXT NOT NULL REFERENCES households (id) ON DELETE CASCADE,
      user_id TEXT NOT NULL,
      PRIMARY KEY (household_id, user_id)
    );
    CREATE INDEX IF NOT EXISTS household_members_user ON household_members (user_id);
  `)
  return db
}
