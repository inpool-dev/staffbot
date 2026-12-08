import { logger } from '../core/logger.js';
import { giveawayRepository as repo } from '../database/giveawayRepository.js';
import {
  buildGiveawayComponents,
  buildGiveawayEmbed,
} from '../ui/giveawayView.js';

const MAX_TIMEOUT = 2_147_483_647;
const timers = new Map();

function shuffle(items) {
  const copy = [...items];
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(Math.random() * (index + 1));
    [copy[index], copy[swap]] = [copy[swap], copy[index]];
  }
  return copy;
}

function viewData(giveaway) {
  const prizes = repo.getPrizes(giveaway.id);
  const entriesCount = repo.countEntries(giveaway.id);
  const winners = repo.getWinners(giveaway.id);

  return {
    embeds: [buildGiveawayEmbed(giveaway, { prizes, entriesCount, winners })],
    components: buildGiveawayComponents(giveaway, { entriesCount }),
  };
}

export async function refreshGiveawayMessage(client, giveawayId) {
  const giveaway = repo.get(giveawayId);
  if (!giveaway?.message_id) {
    return;
  }

  const channel = await client.channels.fetch(giveaway.channel_id).catch(() => null);
  const message = await channel?.messages.fetch(giveaway.message_id).catch(() => null);

  if (!message) {
    return;
  }

  await message.edit(viewData(giveaway)).catch((error) => {
    logger.warn(`Failed to refresh giveaway message #${giveawayId}`, error.message);
  });
}

function clearTimer(giveawayId) {
  const timer = timers.get(giveawayId);
  if (timer) {
    clearTimeout(timer);
    timers.delete(giveawayId);
  }
}

export function scheduleGiveaway(client, giveaway) {
  clearTimer(giveaway.id);

  const delay = Math.max(0, Date.parse(giveaway.ends_at) - Date.now());
  const timer = setTimeout(async () => {
    timers.delete(giveaway.id);

    const current = repo.get(giveaway.id);
    if (!current || current.status !== 'active') {
      return;
    }

    if (Date.parse(current.ends_at) - Date.now() > 0) {
      scheduleGiveaway(client, current);
      return;
    }

    await endGiveaway(client, giveaway.id).catch((error) => {
      logger.error(`Failed to end giveaway #${giveaway.id}`, error);
    });
  }, Math.min(delay, MAX_TIMEOUT));

  timers.set(giveaway.id, timer);
}

export async function createGiveaway(
  client,
  { guildId, channelId, hostId, title, description, durationMinutes, prizeNames },
) {
  const channel = await client.channels.fetch(channelId).catch(() => null);

  if (!channel?.isTextBased()) {
    throw new Error('Не удалось найти канал для розыгрыша.');
  }

  const prizes = prizeNames.filter(Boolean);
  const prizePool = prizes.length > 0 ? prizes : [title];

  const endsAt = new Date(Date.now() + durationMinutes * 60_000).toISOString();
  const id = repo.create({
    guildId,
    channelId,
    hostId,
    title,
    description,
    winnersCount: prizePool.length,
    endsAt,
  });

  for (const name of prizePool) {
    repo.addPrize(id, name);
  }

  const giveaway = repo.get(id);
  const message = await channel.send(viewData(giveaway));
  repo.setMessageId(id, message.id);

  const saved = repo.get(id);
  scheduleGiveaway(client, saved);

  return { giveaway: saved, message };
}

export function joinGiveaway(giveawayId, userId, steamId) {
  const giveaway = repo.get(giveawayId);

  if (!giveaway) {
    throw new Error('Розыгрыш не найден.');
  }

  if (giveaway.status !== 'active') {
    throw new Error('Розыгрыш уже завершён.');
  }

  if (Date.parse(giveaway.ends_at) <= Date.now()) {
    throw new Error('Время участия вышло. Дождись итогов.');
  }

  const added = repo.addEntry(giveawayId, userId, steamId);
  return { giveaway, added };
}

async function announceResults(client, giveaway, winners, prefix = '🎉') {
  const channel = await client.channels.fetch(giveaway.channel_id).catch(() => null);
  if (!channel?.isTextBased()) {
    return;
  }

  if (winners.length === 0) {
    await channel
      .send(`😔 В розыгрыше **«${giveaway.title}»** нет участников. Победителей нет.`)
      .catch(() => {});
    return;
  }

  const lines = winners
    .map(
      (winner) =>
        `${winner.position}. <@${winner.user_id}> — **${winner.prize}**\nSteam: \`${winner.steam_id}\``,
    )
    .join('\n');

  await channel
    .send({
      content: `${prefix} **Розыгрыш «${giveaway.title}» завершён!**\n\n${lines}\n\nSteamID сохранены для автоматической выдачи призов.`,
    })
    .catch((error) => logger.warn(`Failed to announce giveaway #${giveaway.id}`, error.message));
}

function drawWinners(giveaway, entries, prizes, { clear = false } = {}) {
  if (clear) {
    repo.clearWinners(giveaway.id);
  }

  const prizeNames = prizes.length > 0 ? shuffle(prizes.map((prize) => prize.name)) : [giveaway.title];
  const count = Math.min(prizeNames.length, entries.length);
  const picked = shuffle(entries).slice(0, count);

  repo.setWinnersCount(giveaway.id, prizeNames.length);

  picked.forEach((entry, index) => {
    repo.addWinner(giveaway.id, {
      userId: entry.user_id,
      steamId: entry.steam_id,
      prize: prizeNames[index],
      position: index + 1,
    });
  });
}

export async function endGiveaway(client, giveawayId) {
  clearTimer(giveawayId);

  const giveaway = repo.get(giveawayId);
  if (!giveaway || giveaway.status !== 'active') {
    return null;
  }

  const entries = repo.getEntries(giveawayId);
  const prizes = repo.getPrizes(giveawayId);

  repo.updateStatus(giveawayId, 'ended');
  drawWinners(giveaway, entries, prizes);

  const ended = repo.get(giveawayId);
  const winners = repo.getWinners(giveawayId);

  await refreshGiveawayMessage(client, giveawayId);
  await announceResults(client, ended, winners);

  return { giveaway: ended, winners };
}

export async function rerollGiveaway(client, giveawayId) {
  const giveaway = repo.get(giveawayId);

  if (!giveaway) {
    throw new Error('Розыгрыш не найден.');
  }

  if (giveaway.status !== 'ended') {
    throw new Error('Перерозыгрыш доступен только после завершения.');
  }

  const entries = repo.getEntries(giveawayId);
  if (entries.length === 0) {
    throw new Error('В розыгрыше нет участников.');
  }

  const prizes = repo.getPrizes(giveawayId);
  drawWinners(giveaway, entries, prizes, { clear: true });

  const winners = repo.getWinners(giveawayId);
  await refreshGiveawayMessage(client, giveawayId);
  await announceResults(client, giveaway, winners, '🔁');

  return { giveaway, winners };
}

export function addPrize(giveawayId, name) {
  const giveaway = repo.get(giveawayId);
  if (!giveaway) {
    throw new Error('Розыгрыш не найден.');
  }
  repo.addPrize(giveawayId, name);
  repo.setWinnersCount(giveawayId, repo.getPrizes(giveawayId).length);
}

export function removePrize(giveawayId, prizeId) {
  const removed = repo.removePrize(giveawayId, prizeId);

  if (removed) {
    const remaining = repo.getPrizes(giveawayId).length;
    repo.setWinnersCount(giveawayId, Math.max(remaining, 1));
  }

  return removed;
}

export async function resumeActiveGiveaways(client) {
  const active = repo.getActiveAll();

  for (const giveaway of active) {
    if (Date.parse(giveaway.ends_at) <= Date.now()) {
      await endGiveaway(client, giveaway.id).catch((error) => {
        logger.error(`Failed to resume giveaway #${giveaway.id}`, error);
      });
    } else {
      scheduleGiveaway(client, giveaway);
    }
  }

  return active.length;
}
