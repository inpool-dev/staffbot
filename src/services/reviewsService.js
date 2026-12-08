import { MessageFlags } from 'discord.js';
import { reviews as baseReviews } from '../config/reviews.js';
import { getGuildSettings, setGuildSetting } from '../settings/settingsService.js';
import { reviewRepository } from '../database/reviewRepository.js';
import { buildReportCard, buildReviewCard, buildReviewsPanel, ratingInfo } from '../ui/reviewView.js';

const V2_FLAGS = MessageFlags.IsComponentsV2;

function clamp(value, fallback, min, max) {
  const number = Number.parseInt(value, 10);

  if (!Number.isInteger(number)) {
    return fallback;
  }

  return Math.min(Math.max(number, min), max);
}

function parseColor(value, fallback) {
  if (!value) {
    return fallback;
  }

  const hex = String(value).replace(/^#|^0x/i, '');

  return /^[0-9a-f]{6}$/i.test(hex) ? Number.parseInt(hex, 16) : fallback;
}

/** Merges database settings into the base reviews config. */
export function reviewsFromSettings(settings) {
  const config = structuredClone(baseReviews);
  const serverName = settings.reviews_server_name || 'xxx Role Play';

  config.panel.subtitle = `**${serverName}** · оставьте мнение о работе коллег`;
  config.panelColor = parseColor(settings.reviews_panel_color, config.panelColor);
  config.cardColor = parseColor(settings.reviews_card_color, config.cardColor);
  config.reportColor = parseColor(settings.reviews_report_color, config.reportColor);
  config.emojis = {
    ...config.emojis,
    review: settings.reviews_emoji_review || config.emojis.review,
    report: settings.reviews_emoji_report || config.emojis.report,
  };
  config.comment.min = clamp(settings.reviews_comment_min, config.comment.min, 1, 500);
  config.comment.max = clamp(
    settings.reviews_comment_max,
    config.comment.max,
    config.comment.min,
    1000,
  );
  config.cooldownMinutes = clamp(settings.reviews_cooldown_minutes, 0, 0, 10080);
  config.allowSelf = settings.reviews_allow_self === 'true';

  return config;
}

export function reviewChannelId(settings) {
  return settings.reviews_channel_id || baseReviews.channelId;
}

async function fetchChannel(client, channelId) {
  if (!channelId) {
    return null;
  }

  const channel = await client.channels.fetch(channelId).catch(() => null);

  if (!channel?.isTextBased()) {
    throw new Error('Канал не найден или не текстовый.');
  }

  return channel;
}

function sendPanel(channel, config) {
  return channel.send({ components: [buildReviewsPanel(config)], flags: V2_FLAGS });
}

async function deletePanel(client, channelId, messageId) {
  if (!channelId || !messageId) {
    return;
  }

  const channel = await fetchChannel(client, channelId).catch(() => null);
  const message = await channel?.messages.fetch(messageId).catch(() => null);
  await message?.delete().catch(() => {});
}

/**
 * Publishes the review panel. The previous system message is deleted so only
 * one panel with the button exists in the channel.
 */
export async function publishReviewsPanel(client, guildId) {
  const settings = getGuildSettings(guildId);
  const channelId = reviewChannelId(settings);

  if (!channelId) {
    throw new Error('Сначала выбери «Канал отзывов» в настройках.');
  }

  const channel = await fetchChannel(client, channelId);
  const config = reviewsFromSettings(settings);
  await deletePanel(client, channelId, settings.reviews_panel_message_id);

  const message = await sendPanel(channel, config);
  setGuildSetting(guildId, 'reviews_panel_message_id', message.id);

  return { message, config };
}

/**
 * Saves the review, deletes the previous panel, posts the review card and
 * reposts the panel right after the card.
 */
export async function submitReview(client, guildId, { authorId, targetId, rating, comment }) {
  const settings = getGuildSettings(guildId);
  const channelId = reviewChannelId(settings);

  if (!channelId) {
    throw new Error('Сначала выбери «Канал отзывов» в настройках.');
  }

  const config = reviewsFromSettings(settings);
  const trimmed = String(comment ?? '').trim();

  if (!config.allowSelf && authorId === targetId) {
    throw new Error('Нельзя оставить отзыв самому себе.');
  }

  if (trimmed.length < config.comment.min || trimmed.length > config.comment.max) {
    throw new Error(`Комментарий: от ${config.comment.min} до ${config.comment.max} символов.`);
  }

  if (config.cooldownMinutes > 0) {
    const last = reviewRepository.lastByAuthor(guildId, authorId);

    if (last) {
      const elapsedMinutes = (Date.now() - Date.parse(`${last.created_at.replace(' ', 'T')}Z`)) / 60_000;

      if (elapsedMinutes < config.cooldownMinutes) {
        const left = Math.ceil(config.cooldownMinutes - elapsedMinutes);
        throw new Error(`Следующий отзыв можно оставить через ${left} мин.`);
      }
    }
  }

  const channel = await fetchChannel(client, channelId);
  const reviewId = reviewRepository.create({
    guildId,
    channelId,
    messageId: null,
    authorId,
    targetId,
    rating,
    comment: trimmed,
  });

  await deletePanel(client, channelId, settings.reviews_panel_message_id);

  const card = await channel.send({
    components: [buildReviewCard({ reviewId, authorId, targetId, rating, comment: trimmed }, config)],
    flags: V2_FLAGS,
  });

  reviewRepository.setMessageId(reviewId, card.id);

  const panel = await sendPanel(channel, config);
  setGuildSetting(guildId, 'reviews_panel_message_id', panel.id);

  return { reviewId, card, panel };
}

/** Fully removes a review: deletes the Discord message and the DB row, then reposts the panel. */
export async function deleteReview(client, guildId, { reviewId }) {
  const review = reviewRepository.get(Number(reviewId));

  if (!review || review.guild_id !== guildId) {
    throw new Error('Отзыв не найден.');
  }

  const channel = await fetchChannel(client, review.channel_id).catch(() => null);

  if (channel && review.message_id) {
    const message = await channel.messages.fetch(review.message_id).catch(() => null);
    await message?.delete().catch(() => {});
  }

  reviewRepository.delete(Number(reviewId));

  const settings = getGuildSettings(guildId);
  const channelId = reviewChannelId(settings);

  if (channelId) {
    const ch = await fetchChannel(client, channelId);
    const config = reviewsFromSettings(settings);
    await deletePanel(client, channelId, settings.reviews_panel_message_id);
    const panel = await sendPanel(ch, config);
    setGuildSetting(guildId, 'reviews_panel_message_id', panel.id);
  }

  return { reviewId };
}

/** Sends a complaint about a review into the separate moderation channel. */
export async function reportReview(client, guildId, { reviewId, reporterId, reason }) {
  const settings = getGuildSettings(guildId);
  const channelId = settings.reviews_report_channel_id;

  if (!channelId) {
    throw new Error('Выбери «Канал жалоб на отзывы» в /settings.');
  }

  const review = reviewRepository.get(Number(reviewId));

  if (!review || review.guild_id !== guildId) {
    throw new Error('Отзыв не найден.');
  }

  const channel = await fetchChannel(client, channelId);
  const config = reviewsFromSettings(settings);
  const info = ratingInfo(review.rating);
  const reportRoleId = settings.reviews_report_role_id;
  const content = reportRoleId ? `<@&${reportRoleId}>` : '';

  const message = await channel.send({
    content,
    components: [buildReportCard({ review, reporterId, reason, info }, config)],
    flags: V2_FLAGS,
  });

  return { message, review };
}
