import { db } from '../database/database.js';

export const steamRepository = {
  get(guildId, userId) {
    return db
      .prepare('SELECT steam_id, linked_at FROM steam_accounts WHERE guild_id = ? AND user_id = ?')
      .get(guildId, userId) ?? null;
  },

  set(guildId, userId, steamId) {
    db.prepare(
      `INSERT INTO steam_accounts (guild_id, user_id, steam_id, linked_at)
       VALUES (?, ?, ?, datetime('now'))
       ON CONFLICT(guild_id, user_id) DO UPDATE SET
         steam_id = excluded.steam_id,
         linked_at = excluded.linked_at`,
    ).run(guildId, userId, steamId);
  },

  remove(guildId, userId) {
    db.prepare('DELETE FROM steam_accounts WHERE guild_id = ? AND user_id = ?').run(guildId, userId);
  },
};
