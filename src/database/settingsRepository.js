import { db } from './database.js';

export const settingsRepository = {
  getAll(guildId) {
    const rows = db
      .prepare('SELECT key, value FROM settings WHERE guild_id = ?')
      .all(guildId);

    return Object.fromEntries(rows.map((row) => [row.key, row.value]));
  },

  get(guildId, key) {
    const row = db
      .prepare('SELECT value FROM settings WHERE guild_id = ? AND key = ?')
      .get(guildId, key);

    return row?.value ?? null;
  },

  set(guildId, key, value) {
    db.prepare(
      `INSERT INTO settings (guild_id, key, value, updated_at)
       VALUES (?, ?, ?, datetime('now'))
       ON CONFLICT(guild_id, key) DO UPDATE SET
         value = excluded.value,
         updated_at = excluded.updated_at`,
    ).run(guildId, key, value);
  },

  remove(guildId, key) {
    db.prepare('DELETE FROM settings WHERE guild_id = ? AND key = ?').run(guildId, key);
  },

  reset(guildId) {
    db.prepare('DELETE FROM settings WHERE guild_id = ?').run(guildId);
  },
};
