import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';

const dataDirectory = fileURLToPath(new URL('../../data/', import.meta.url));
mkdirSync(dataDirectory, { recursive: true });

export const db = new DatabaseSync(join(dataDirectory, 'bot.sqlite'));

db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS settings (
    guild_id   TEXT NOT NULL,
    key        TEXT NOT NULL,
    value      TEXT NOT NULL,
    updated_at TEXT NOT NULL DEFAULT (datetime('now')),
    PRIMARY KEY (guild_id, key)
  );

  CREATE TABLE IF NOT EXISTS steam_accounts (
    guild_id  TEXT NOT NULL,
    user_id   TEXT NOT NULL,
    steam_id  TEXT NOT NULL,
    linked_at TEXT NOT NULL DEFAULT (datetime('now')),
    PRIMARY KEY (guild_id, user_id)
  );

  CREATE TABLE IF NOT EXISTS giveaways (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    guild_id      TEXT NOT NULL,
    channel_id    TEXT NOT NULL,
    message_id    TEXT,
    host_id       TEXT NOT NULL,
    title         TEXT NOT NULL,
    description   TEXT NOT NULL DEFAULT '',
    winners_count INTEGER NOT NULL DEFAULT 1,
    status        TEXT NOT NULL DEFAULT 'active',
    ends_at       TEXT NOT NULL,
    created_at    TEXT NOT NULL DEFAULT (datetime('now')),
    ended_at      TEXT
  );

  CREATE TABLE IF NOT EXISTS giveaway_prizes (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    giveaway_id INTEGER NOT NULL REFERENCES giveaways(id) ON DELETE CASCADE,
    name        TEXT NOT NULL,
    created_at  TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS giveaway_entries (
    giveaway_id INTEGER NOT NULL REFERENCES giveaways(id) ON DELETE CASCADE,
    user_id     TEXT NOT NULL,
    steam_id    TEXT NOT NULL,
    joined_at   TEXT NOT NULL DEFAULT (datetime('now')),
    PRIMARY KEY (giveaway_id, user_id)
  );

  CREATE TABLE IF NOT EXISTS giveaway_winners (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    giveaway_id INTEGER NOT NULL REFERENCES giveaways(id) ON DELETE CASCADE,
    user_id     TEXT NOT NULL,
    steam_id    TEXT NOT NULL,
    prize       TEXT NOT NULL,
    position    INTEGER NOT NULL,
    created_at  TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS reviews (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    guild_id   TEXT NOT NULL,
    channel_id TEXT NOT NULL,
    message_id TEXT,
    author_id  TEXT NOT NULL,
    target_id  TEXT NOT NULL,
    rating     INTEGER NOT NULL,
    comment    TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS warns (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    guild_id      TEXT NOT NULL,
    user_id       TEXT NOT NULL,
    moderator_id  TEXT NOT NULL,
    weight        REAL NOT NULL DEFAULT 1.0,
    reason        TEXT NOT NULL,
    status        TEXT NOT NULL DEFAULT 'active',
    channel_id    TEXT,
    message_id    TEXT,
    created_at    TEXT NOT NULL DEFAULT (datetime('now')),
    removed_at    TEXT,
    removed_by    TEXT,
    remove_reason TEXT
  );

  CREATE INDEX IF NOT EXISTS idx_warns_user ON warns (guild_id, user_id, status);

  CREATE TABLE IF NOT EXISTS warn_alerts (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    guild_id   TEXT NOT NULL,
    user_id    TEXT NOT NULL,
    channel_id TEXT,
    message_id TEXT,
    handled_by TEXT,
    handled_at TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE INDEX IF NOT EXISTS idx_warn_alerts_user ON warn_alerts (guild_id, user_id);
`);
