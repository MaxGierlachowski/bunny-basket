import { openSqlite } from '@mxgi/app-kit/sqlite'
import type { DatabaseSync } from 'node:sqlite'

export type Db = DatabaseSync

/** Opens the SQLite database in DATA_DIR (":memory:" in tests). Accounts live in Logto, users here are just ids. */
export function openDb(dataDir = process.env.DATA_DIR ?? './data') {
  const db = openSqlite(dataDir, 'bunny-basket.db')
  migrateTokens(db)
  db.exec(`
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
      writers TEXT,
      PRIMARY KEY (scope, kind, id)
    );
    CREATE INDEX IF NOT EXISTS records_rev ON records (scope, rev);
    -- Personal tokens, one per user and kind: "list" opens /api/v1 (scripts), "mcp" opens /mcp (AI agents).
    -- Only the SHA-256 is kept, hint is shown in the app.
    CREATE TABLE IF NOT EXISTS api_tokens (
      user_id TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
      kind TEXT NOT NULL DEFAULT 'list',
      hash TEXT NOT NULL UNIQUE,
      hint TEXT NOT NULL,
      created_at TEXT NOT NULL,
      last_used_at TEXT,
      PRIMARY KEY (user_id, kind)
    );
    -- Recipe pictures set through MCP (images.ts), served without login under an unguessable name.
    -- Belong to one recipe of one household and go with it.
    CREATE TABLE IF NOT EXISTS images (
      id TEXT PRIMARY KEY,
      household_id TEXT NOT NULL REFERENCES households (id) ON DELETE CASCADE,
      recipe_id TEXT NOT NULL,
      type TEXT NOT NULL,
      data BLOB NOT NULL,
      size INTEGER NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS images_recipe ON images (household_id, recipe_id);
    -- Support chat (support.ts): the Chatwoot contact of a user, created with the first message.
    CREATE TABLE IF NOT EXISTS support_contacts (
      user_id TEXT PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
      source_id TEXT NOT NULL
    );
    -- AI keys (aiKeys.ts), one per user and purpose ("buddy", "photos"). AES-256-GCM under AI_KEY_SECRET, bound to
    -- user, purpose, provider and address. hint: the last four characters, the only part the API shows.
    CREATE TABLE IF NOT EXISTS ai_keys (
      user_id TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
      purpose TEXT NOT NULL,
      provider TEXT NOT NULL,
      model TEXT,
      base_url TEXT,
      nonce BLOB NOT NULL,
      ciphertext BLOB NOT NULL,
      hint TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      PRIMARY KEY (user_id, purpose)
    );
    -- Buddy's chat (buddy/history.ts): one endless conversation per person, never shared with the household.
    -- seq is the order (given by the server, so two phones cannot mix it up), rev grows with every change (pull cursor).
    -- parts: widgets, sources, actions and confirmations as JSON. status: done, queued, running, failed, stopped.
    CREATE TABLE IF NOT EXISTS buddy_messages (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
      seq INTEGER NOT NULL,
      client_id TEXT,
      role TEXT NOT NULL,
      text TEXT NOT NULL DEFAULT '',
      parts TEXT NOT NULL DEFAULT '[]',
      status TEXT NOT NULL DEFAULT 'done',
      activity TEXT,
      created_at TEXT NOT NULL,
      rev INTEGER NOT NULL,
      -- The answer read content from outside (web, other people's records), and the addresses it got to know there
      untrusted INTEGER NOT NULL DEFAULT 0,
      urls TEXT NOT NULL DEFAULT '[]',
      UNIQUE (user_id, seq),
      UNIQUE (user_id, client_id)
    );
    CREATE INDEX IF NOT EXISTS buddy_messages_rev ON buddy_messages (user_id, rev);
    -- The running summary the model gets instead of old messages. epoch changes when the history is deleted.
    CREATE TABLE IF NOT EXISTS buddy_state (
      user_id TEXT PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
      epoch TEXT NOT NULL,
      summary TEXT NOT NULL DEFAULT '',
      summary_seq INTEGER NOT NULL DEFAULT 0
    );
    -- What Buddy did (undo: the records before and the time it wrote them) or waits to do (confirm: the exact input).
    CREATE TABLE IF NOT EXISTS buddy_actions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
      message_id TEXT NOT NULL,
      kind TEXT NOT NULL,
      tool TEXT NOT NULL,
      input TEXT NOT NULL DEFAULT '{}',
      options TEXT,
      changes TEXT,
      expires_at TEXT,
      used_at TEXT,
      created_at TEXT NOT NULL
    );
  `)
  addColumn(db, 'records', 'writers', 'TEXT')
  addColumn(db, 'buddy_messages', 'untrusted', 'INTEGER NOT NULL DEFAULT 0')
  addColumn(db, 'buddy_messages', 'urls', "TEXT NOT NULL DEFAULT '[]'")
  return db
}

/** Columns added after a table was first created. Older records have no writers: nobody knows who wrote them. */
function addColumn(db: Db, table: string, column: string, type: string) {
  const columns = db.prepare(`SELECT name FROM pragma_table_info('${table}')`).all() as { name: string }[]
  if (!columns.some((c) => c.name === column)) db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${type}`)
}

/** Before MCP there was one token per user, all of them for the list. They keep working as kind "list". */
function migrateTokens(db: Db) {
  const columns = db.prepare("SELECT name FROM pragma_table_info('api_tokens')").all() as { name: string }[]
  if (!columns.length || columns.some((c) => c.name === 'kind')) return
  db.exec(`
    BEGIN;
    ALTER TABLE api_tokens RENAME TO api_tokens_old;
    CREATE TABLE api_tokens (
      user_id TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
      kind TEXT NOT NULL DEFAULT 'list',
      hash TEXT NOT NULL UNIQUE,
      hint TEXT NOT NULL,
      created_at TEXT NOT NULL,
      last_used_at TEXT,
      PRIMARY KEY (user_id, kind)
    );
    INSERT INTO api_tokens (user_id, kind, hash, hint, created_at, last_used_at) SELECT user_id, 'list', hash, hint, created_at, last_used_at FROM api_tokens_old;
    DROP TABLE api_tokens_old;
    COMMIT;
  `)
}
