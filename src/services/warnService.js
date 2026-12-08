import { getGuildSetting } from '../settings/settingsService.js';
import { warnRepository } from '../database/warnRepository.js';
import {
  buildWarnBatchRemovedCard,
  buildWarnLogCard,
  buildWarnRemovedCard,
  buildWarnThresholdAlert,
} from '../ui/warnView.js';

const MERGE_REASON = 'Слияние 0.5 × 3';
const ALERT_THRESHOLD = 3;

async function avatarOf(client, guildId, userId) {
  const guild = client.guilds.cache.get(guildId) ?? (await client.guilds.fetch(guildId).catch(() => null));
  const member = await guild?.members.fetch(userId).catch(() => null);

  return member?.displayAvatarURL({ size: 128 }) ?? null;
}

async function postLogCard(client, guildId, embed, components = []) {
  const channelId = getGuildSetting(guildId, 'warn_log_channel_id');

  if (!channelId) {
    return null;
  }

  const channel = await client.channels.fetch(channelId).catch(() => null);

  if (!channel?.isTextBased()) {
    return null;
  }

  const pingRoleId = getGuildSetting(guildId, 'warn_ping_role_id');
  const content = pingRoleId ? `<@&${pingRoleId}>` : undefined;

  try {
    return await channel.send({ content, embeds: [embed], components });
  } catch {
    return null;
  }
}

/** Merges every complete group of three 0.5 warns into one full warn. */
function mergeHalves(guildId, targetId, moderatorId) {
  const merged = [];

  for (;;) {
    const halves = warnRepository
      .activeByUser(guildId, targetId)
      .filter((warn) => Number(warn.weight) === 0.5)
      .sort((left, right) => left.id - right.id);

    if (halves.length < 3) {
      break;
    }

    for (const warn of halves.slice(0, 3)) {
      warnRepository.remove(warn.id, moderatorId, MERGE_REASON);
    }

    merged.push(
      warnRepository.create({
        guildId,
        userId: targetId,
        moderatorId,
        weight: 1,
        reason: MERGE_REASON,
      }),
    );
  }

  return merged;
}

/** Issues `amount` warns to a single target and posts the log cards. */
export async function issueWarns(client, guildId, { targetId, moderatorId, weight, amount, reason }) {
  const fullWarnCount = () =>
    warnRepository
      .activeByUser(guildId, targetId)
      .filter((warn) => Number(warn.weight) >= 1).length;

  const before = fullWarnCount();
  const ids = [];

  for (let index = 0; index < amount; index += 1) {
    ids.push(
      warnRepository.create({
        guildId,
        userId: targetId,
        moderatorId,
        weight,
        reason,
      }),
    );
  }

  const mergedIds = mergeHalves(guildId, targetId, moderatorId);
  const counts = warnRepository.counts(guildId, targetId);
  const avatarUrl = await avatarOf(client, guildId, targetId);
  const createdAt = new Date().toISOString();

  const card = buildWarnLogCard({
    targetId,
    moderatorId,
    weight,
    amount,
    reason,
    ids,
    avatarUrl,
    createdAt,
  });

  const message = await postLogCard(client, guildId, card);

  if (message) {
    for (const id of ids) {
      warnRepository.setMessage(id, message.channel.id, message.id);
    }
  }

  for (const mergedId of mergedIds) {
    const mergeCard = buildWarnLogCard({
      targetId,
      moderatorId,
      weight: 1,
      amount: 1,
      reason: MERGE_REASON,
      ids: [mergedId],
      avatarUrl,
      createdAt,
    });

    const mergeMessage = await postLogCard(client, guildId, mergeCard);

    if (mergeMessage) {
      warnRepository.setMessage(mergedId, mergeMessage.channel.id, mergeMessage.id);
    }
  }

  if (before < ALERT_THRESHOLD && fullWarnCount() >= ALERT_THRESHOLD) {
    const alertId = warnRepository.createAlert({ guildId, userId: targetId });
    const alert = buildWarnThresholdAlert({
      alertId,
      targetId,
      warns: warnRepository.activeByUser(guildId, targetId),
      count: counts.count,
      warnCount: counts.warnCount,
      halfCount: counts.halfCount,
      avatarUrl,
    });

    const alertMessage = await postLogCard(client, guildId, alert.embeds[0], alert.components);

    if (alertMessage) {
      warnRepository.setAlertMessage(alertId, alertMessage.channel.id, alertMessage.id);
    }
  }

  return { ids: [...ids, ...mergedIds], ...counts };
}

/** Soft-removes a warn and turns the log card into a removal card. */
export async function removeWarn(client, guildId, { warnId, removedBy, reason, postCard = true }) {
  const warn = warnRepository.get(warnId);

  if (!warn || warn.guild_id !== guildId) {
    throw new Error('Варн не найден.');
  }

  if (warn.status !== 'active') {
    throw new Error('Этот варн уже снят.');
  }

  warnRepository.remove(warnId, removedBy, reason);

  if (postCard) {
    const avatarUrl = await avatarOf(client, guildId, warn.user_id);
    const card = buildWarnRemovedCard({
      targetId: warn.user_id,
      weight: warn.weight,
      reason: warn.reason,
      removedBy,
      removeReason: reason,
      warnId,
      avatarUrl,
    });

    await postLogCard(client, guildId, card);
  }

  return warnRepository.counts(guildId, warn.user_id);
}

/** Removes several warns, then posts one summary card for the whole batch. */
export async function removeWarns(client, guildId, { warnIds, removedBy, reason }) {
  const before = warnIds
    .map((warnId) => warnRepository.get(warnId))
    .filter((warn) => warn && warn.guild_id === guildId && warn.status === 'active');

  const batch = before.length > 1;
  let counts = null;

  if (before.length === 0) {
    throw new Error('Эти варны уже сняты. Открой список заново.');
  }

  for (const warn of before) {
    counts = await removeWarn(client, guildId, {
      warnId: warn.id,
      removedBy,
      reason,
      postCard: !batch,
    });
  }

  if (batch) {
    const targetId = before[0].user_id;
    const avatarUrl = await avatarOf(client, guildId, targetId);

    const card = buildWarnBatchRemovedCard({
      targetId,
      warns: before,
      removedBy,
      reason,
      count: counts?.count ?? 0,
      warnCount: counts?.warnCount ?? 0,
      halfCount: counts?.halfCount ?? 0,
      avatarUrl,
    });

    await postLogCard(client, guildId, card);
  }

  return counts;
}
