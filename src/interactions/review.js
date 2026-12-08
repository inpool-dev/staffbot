import { MessageFlags, PermissionFlagsBits } from 'discord.js';
import { reviewRepository } from '../database/reviewRepository.js';
import { getGuildSettings } from '../settings/settingsService.js';
import { buildReportModal, buildReviewModal } from '../ui/reviewView.js';
import { deleteReview, reportReview, reviewsFromSettings, submitReview } from '../services/reviewsService.js';
import { hasAccess } from '../core/access.js';

const ephemeral = (content) => ({ content, flags: MessageFlags.Ephemeral });

function checkAccess(interaction, feature) {
  if (!hasAccess(interaction.guildId, interaction.member, feature)) {
    throw new Error('У тебя нет доступа к этой функции.');
  }
}

async function respondError(interaction, error) {
  const payload = ephemeral(`❌ ${error.message ?? 'Не удалось выполнить действие.'}`);

  if (interaction.replied || interaction.deferred) {
    await interaction.followUp(payload).catch(() => {});
  } else {
    await interaction.reply(payload).catch(() => {});
  }
}

async function handleOpen(interaction) {
  const settings = getGuildSettings(interaction.guildId);

  if (settings.reviews_enabled !== 'true') {
    throw new Error('Система отзывов выключена в настройках.');
  }

  checkAccess(interaction, 'access_button_review_open');
  await interaction.showModal(buildReviewModal(reviewsFromSettings(settings)));
}

async function handleSubmit(interaction) {
  const settings = getGuildSettings(interaction.guildId);
  const config = reviewsFromSettings(settings);
  const targetId = interaction.fields.getSelectedUsers('target', true)?.first()?.id;
  const rating = interaction.fields.getStringSelectValues('rating')[0];
  const comment = interaction.fields.getTextInputValue('comment');

  if (!targetId) {
    throw new Error('Выбери пользователя.');
  }

  if (!config.ratings.some((item) => item.value === rating)) {
    throw new Error('Выбери оценку от 1 до 5.');
  }

  await interaction.deferReply({ flags: MessageFlags.Ephemeral });
  const { reviewId } = await submitReview(interaction.client, interaction.guildId, {
    authorId: interaction.user.id,
    targetId,
    rating,
    comment,
  });

  await interaction.editReply(ephemeral(`✅ Отзыв \`${reviewId}\` опубликован.`));
}

async function handleReport(interaction, reviewId) {
  checkAccess(interaction, 'access_button_review_report');
  await interaction.showModal(buildReportModal(reviewId));
}

async function handleReportSubmit(interaction, reviewId) {
  const reason = interaction.fields.getTextInputValue('reason').trim();

  await interaction.deferReply({ flags: MessageFlags.Ephemeral });
  await reportReview(interaction.client, interaction.guildId, {
    reviewId,
    reporterId: interaction.user.id,
    reason,
  });

  await interaction.editReply(ephemeral('✅ Жалоба отправлена модерации.'));
}

async function handleDelete(interaction, reviewId) {
  checkAccess(interaction, 'access_button_review_delete');
  const review = reviewRepository.get(Number(reviewId));

  if (!review || review.guild_id !== interaction.guildId) {
    throw new Error('Отзыв не найден.');
  }

  const isAuthor = review.author_id === interaction.user.id;
  const canManage = interaction.memberPermissions?.has(PermissionFlagsBits.ManageGuild);

  if (!isAuthor && !canManage) {
    throw new Error('Только автор отзыва или модератор может удалить его.');
  }

  await interaction.deferReply({ flags: MessageFlags.Ephemeral });
  await deleteReview(interaction.client, interaction.guildId, { reviewId });

  await interaction.editReply(ephemeral('✅ Отзыв удалён.'));
}

export default {
  prefix: 'review',

  async execute(client, interaction) {
    if (!interaction.inGuild()) {
      return respondError(interaction, new Error('Работает только на сервере.'));
    }

    const [, action, argument] = interaction.customId.split(':');

    try {
      switch (action) {
        case 'open':
          await handleOpen(interaction);
          break;
        case 'submit':
          await handleSubmit(interaction);
          break;
        case 'report':
          await handleReport(interaction, argument);
          break;
        case 'reportSubmit':
          await handleReportSubmit(interaction, argument);
          break;
        case 'delete':
          await handleDelete(interaction, argument);
          break;
        default:
          break;
      }
    } catch (error) {
      await respondError(interaction, error);
    }
  },
};
