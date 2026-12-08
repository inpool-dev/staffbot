import { db } from './database.js';

export const reviewRepository = {
  create({ guildId, channelId, messageId, authorId, targetId, rating, comment }) {
    const result = db
      .prepare(
        `INSERT INTO reviews
           (guild_id, channel_id, message_id, author_id, target_id, rating, comment)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(guildId, channelId, messageId, authorId, targetId, rating, comment);

    return Number(result.lastInsertRowid);
  },

  get(id) {
    return db.prepare('SELECT * FROM reviews WHERE id = ?').get(id) ?? null;
  },

  setMessageId(id, messageId) {
    db.prepare('UPDATE reviews SET message_id = ? WHERE id = ?').run(messageId, id);
  },

  lastByAuthor(guildId, authorId) {
    return (
      db
        .prepare(
          'SELECT * FROM reviews WHERE guild_id = ? AND author_id = ? ORDER BY id DESC LIMIT 1',
        )
        .get(guildId, authorId) ?? null
    );
  },

  countByTarget(guildId, targetId) {
    const row = db
      .prepare('SELECT COUNT(*) AS count, AVG(rating) AS average FROM reviews WHERE guild_id = ? AND target_id = ?')
      .get(guildId, targetId);

    return { count: Number(row.count), average: row.average ? Number(row.average) : 0 };
  },

  delete(id) {
    db.prepare('DELETE FROM reviews WHERE id = ?').run(id);
  },
};
