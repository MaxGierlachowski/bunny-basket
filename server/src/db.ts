import { chmodSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'

export type Db = DatabaseSync

/** Opens the SQLite database in DATA_DIR (":memory:" in tests). Accounts live in Logto, users here are just ids. */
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

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );
    -- Households share recipes, plan and shopping list. Diaries stay per person.
    CREATE TABLE IF NOT EXISTS households (
      id TEXT PRIMARY KEY,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS household_members (
      household_id TEXT NOT NULL REFERENCES households (id) ON DELETE CASCADE,
      user_id TEXT NOT NULL UNIQUE REFERENCES users (id) ON DELETE CASCADE,
      PRIMARY KEY (household_id, user_id)
    );
    CREATE TABLE IF NOT EXISTS invites (
      code TEXT PRIMARY KEY,
      household_id TEXT NOT NULL REFERENCES households (id) ON DELETE CASCADE,
      expires_at TEXT NOT NULL
    );
    -- Synced records. scope is a household id (shared kinds) or "u:" + user id (personal kinds).
    -- rev grows with every write and is the pull cursor.
    CREATE TABLE IF NOT EXISTS records (
      scope TEXT NOT NULL,
      kind TEXT NOT NULL,
      id TEXT NOT NULL,
      data TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      deleted INTEGER NOT NULL DEFAULT 0,
      rev INTEGER NOT NULL,
      PRIMARY KEY (scope, kind, id)
    );
    CREATE INDEX IF NOT EXISTS records_rev ON records (scope, rev);
    -- Personal API token for scripts (one per user). Only the SHA-256 is kept, hint is shown in the app.
    CREATE TABLE IF NOT EXISTS api_tokens (
      user_id TEXT PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
      hash TEXT NOT NULL UNIQUE,
      hint TEXT NOT NULL,
      created_at TEXT NOT NULL,
      last_used_at TEXT
    );
    -- Support chat (support.ts): the Chatwoot contact of a user, created with the first message.
    CREATE TABLE IF NOT EXISTS support_contacts (
      user_id TEXT PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
      source_id TEXT NOT NULL
    );
  `)
  return db
}
