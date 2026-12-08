import { db } from './database.js';

export const warnRepository = {
  create({ guildId, userId, moderatorId, weight, reason }) {
    const result = db
      .prepare(
        `INSERT INTO warns (guild_id, user_id, moderator_id, weight, reason)
         VALUES (?, ?, ?, ?, ?)`,
      )
      .run(guildId, userId, moderatorId, weight, reason);

    return Number(result.lastInsertRowid);
  },

  get(id) {
    return db.prepare('SELECT * FROM warns WHERE id = ?').get(id) ?? null;
  },

  setMessage(id, channelId, messageId) {
    db.prepare('UPDATE warns SET channel_id = ?, message_id = ? WHERE id = ?').run(
      channelId,
      messageId,
      id,
    );
  },

  activeByUser(guildId, userId) {
    return db
      .prepare(
        `SELECT * FROM warns
         WHERE guild_id = ? AND user_id = ? AND status = 'active'
         ORDER BY id DESC`,
      )
      .all(guildId, userId);
  },

  allByUser(guildId, userId) {
    return db
      .prepare('SELECT * FROM warns WHERE guild_id = ? AND user_id = ? ORDER BY id DESC')
      .all(guildId, userId);
  },

  counts(guildId, userId) {
    const row = db
      .prepare(
        `SELECT COUNT(*) AS count,
                COALESCE(SUM(CASE WHEN weight >= 1 THEN 1 ELSE 0 END), 0) AS warn_count,
                COALESCE(SUM(CASE WHEN weight < 1 THEN 1 ELSE 0 END), 0) AS half_count
         FROM warns
         WHERE guild_id = ? AND user_id = ? AND status = 'active'`,
      )
      .get(guildId, userId);

    return {
      count: Number(row.count),
      warnCount: Number(row.warn_count),
      halfCount: Number(row.half_count),
    };
  },

  remove(id, removedBy, reason) {
    db.prepare(
      `UPDATE warns
       SET status = 'removed', removed_at = datetime('now'), removed_by = ?, remove_reason = ?
       WHERE id = ?`,
    ).run(removedBy, reason, id);
  },

  createAlert({ guildId, userId }) {
    const result = db
      .prepare('INSERT INTO warn_alerts (guild_id, user_id) VALUES (?, ?)')
      .run(guildId, userId);

    return Number(result.lastInsertRowid);
  },

  setAlertMessage(id, channelId, messageId) {
    db.prepare('UPDATE warn_alerts SET channel_id = ?, message_id = ? WHERE id = ?').run(
      channelId,
      messageId,
      id,
    );
  },

  getAlert(id) {
    return db.prepare('SELECT * FROM warn_alerts WHERE id = ?').get(id) ?? null;
  },

  markAlertHandled(id, handledBy) {
    db.prepare(
      `UPDATE warn_alerts SET handled_by = ?, handled_at = datetime('now')
       WHERE id = ? AND handled_by IS NULL`,
    ).run(handledBy, id);
  },
};
