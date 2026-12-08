import { db } from '../database/database.js';

const toId = (value) => Number(value);

export const giveawayRepository = {
  create({ guildId, channelId, hostId, title, description, winnersCount, endsAt }) {
    const result = db
      .prepare(
        `INSERT INTO giveaways
           (guild_id, channel_id, host_id, title, description, winners_count, ends_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(guildId, channelId, hostId, title, description, winnersCount, endsAt);

    return toId(result.lastInsertRowid);
  },

  get(id) {
    return db.prepare('SELECT * FROM giveaways WHERE id = ?').get(id) ?? null;
  },

  getActiveAll() {
    return db.prepare("SELECT * FROM giveaways WHERE status = 'active'").all();
  },

  updateStatus(id, status) {
    db.prepare(
      `UPDATE giveaways SET status = ?, ended_at = datetime('now') WHERE id = ?`,
    ).run(status, id);
  },

  setWinnersCount(id, count) {
    db.prepare('UPDATE giveaways SET winners_count = ? WHERE id = ?').run(count, id);
  },

  setMessageId(id, messageId) {
    db.prepare('UPDATE giveaways SET message_id = ? WHERE id = ?').run(messageId, id);
  },

  addPrize(giveawayId, name) {
    db.prepare('INSERT INTO giveaway_prizes (giveaway_id, name) VALUES (?, ?)').run(
      giveawayId,
      name,
    );
  },

  getPrizes(giveawayId) {
    return db
      .prepare('SELECT * FROM giveaway_prizes WHERE giveaway_id = ? ORDER BY id')
      .all(giveawayId);
  },

  removePrize(giveawayId, prizeId) {
    const result = db
      .prepare('DELETE FROM giveaway_prizes WHERE id = ? AND giveaway_id = ?')
      .run(prizeId, giveawayId);
    return result.changes > 0;
  },

  addEntry(giveawayId, userId, steamId) {
    const result = db
      .prepare('INSERT OR IGNORE INTO giveaway_entries (giveaway_id, user_id, steam_id) VALUES (?, ?, ?)')
      .run(giveawayId, userId, steamId);
    return result.changes > 0;
  },

  getEntries(giveawayId) {
    return db
      .prepare('SELECT * FROM giveaway_entries WHERE giveaway_id = ? ORDER BY joined_at')
      .all(giveawayId);
  },

  countEntries(giveawayId) {
    const row = db
      .prepare('SELECT COUNT(*) AS count FROM giveaway_entries WHERE giveaway_id = ?')
      .get(giveawayId);
    return Number(row.count);
  },

  addWinner(giveawayId, { userId, steamId, prize, position }) {
    db.prepare(
      `INSERT INTO giveaway_winners (giveaway_id, user_id, steam_id, prize, position)
       VALUES (?, ?, ?, ?, ?)`,
    ).run(giveawayId, userId, steamId, prize, position);
  },

  clearWinners(giveawayId) {
    db.prepare('DELETE FROM giveaway_winners WHERE giveaway_id = ?').run(giveawayId);
  },

  getWinners(giveawayId) {
    return db
      .prepare('SELECT * FROM giveaway_winners WHERE giveaway_id = ? ORDER BY position')
      .all(giveawayId);
  },
};
