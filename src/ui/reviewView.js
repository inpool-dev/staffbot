import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ContainerBuilder,
  LabelBuilder,
  ModalBuilder,
  SeparatorBuilder,
  SeparatorSpacingSize,
  StringSelectMenuBuilder,
  StringSelectMenuOptionBuilder,
  TextDisplayBuilder,
  TextInputBuilder,
  TextInputStyle,
  UserSelectMenuBuilder,
} from 'discord.js';
import { reviews } from '../config/reviews.js';

export const REVIEW_IDS = {
  open: 'review:open',
  submit: 'review:submit',
  report: (reviewId) => `review:report:${reviewId}`,
  reportSubmit: (reviewId) => `review:reportSubmit:${reviewId}`,
  delete: (reviewId) => `review:delete:${reviewId}`,
};

const text = (content) => new TextDisplayBuilder().setContent(content);

const divider = () =>
  new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small);

const ratings = new Map(reviews.ratings.map((rating) => [rating.value, rating]));

export function ratingInfo(value) {
  return ratings.get(String(value)) ?? { value, stars: '★☆☆☆☆', label: 'Без оценки' };
}

/** System message with the review button. Reposted at the bottom after every review. */
export function buildReviewsPanel(config = reviews) {
  const panel = config.panel;

  return new ContainerBuilder()
    .setAccentColor(config.panelColor)
    .addTextDisplayComponents(text(`# ${config.emojis.title} ${panel.title}`))
    .addTextDisplayComponents(text(panel.subtitle))
    .addSeparatorComponents(divider())
    .addTextDisplayComponents(text(`## ${panel.stepsTitle}`))
    .addTextDisplayComponents(
      text(panel.steps.map((step, index) => `> ${index + 1}️⃣ ${step}`).join('\n')),
    )
    .addSeparatorComponents(divider())
    .addTextDisplayComponents(text(panel.note))
    .addSeparatorComponents(divider())
    .addActionRowComponents(
      new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId(REVIEW_IDS.open)
          .setLabel(panel.buttonLabel)
          .setEmoji('🖌️')
          .setStyle(ButtonStyle.Secondary),
      ),
    )
    .addTextDisplayComponents(text(panel.footer));
}

/** Published review card. */
export function buildReviewCard({ reviewId, authorId, targetId, rating, comment }, config = reviews) {
  const info = ratingInfo(rating);

  return new ContainerBuilder()
    .setAccentColor(config.cardColor)
    .addTextDisplayComponents(
      text(`# ${config.emojis.review} Новый отзыв · ${info.stars}`),
    )
    .addTextDisplayComponents(
      text(`**${info.label}** · \`${info.value}/5\` · От <@${authorId}> → <@${targetId}>`),
    )
    .addTextDisplayComponents(text(`> ${comment.replace(/\n/g, '\n> ')}`))
    .addTextDisplayComponents(text(`xxx Reviews · \`${reviewId}\``))
    .addActionRowComponents(
      new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId(REVIEW_IDS.report(reviewId))
          .setLabel('Пожаловаться')
          .setEmoji(config.emojis.report)
          .setStyle(ButtonStyle.Secondary),
      ),
    );
}

export function buildReviewModal(config = reviews) {
  const target = new UserSelectMenuBuilder()
    .setCustomId('target')
    .setPlaceholder('Выберите пользователя...')
    .setMinValues(1)
    .setMaxValues(1);

  const rating = new StringSelectMenuBuilder()
    .setCustomId('rating')
    .setPlaceholder('Оценка 1–5...')
    .addOptions(
      config.ratings.map((item) =>
        new StringSelectMenuOptionBuilder()
          .setLabel(`${item.value} ★ ${item.label}`)
          .setValue(item.value)
          .setEmoji('⭐'),
      ),
    );

  const comment = new TextInputBuilder()
    .setCustomId('comment')
    .setStyle(TextInputStyle.Paragraph)
    .setRequired(true)
    .setMinLength(config.comment.min)
    .setMaxLength(config.comment.max)
    .setPlaceholder('Напишите отзыв...');

  return new ModalBuilder()
    .setCustomId(REVIEW_IDS.submit)
    .setTitle(`${config.emojis.review} Новый отзыв`)
    .addLabelComponents(
      new LabelBuilder()
        .setLabel('Кому отзыв')
        .setDescription('Выберите пользователя сервера')
        .setUserSelectMenuComponent(target),
      new LabelBuilder()
        .setLabel('Оценка')
        .setDescription('От 1 до 5 звёзд')
        .setStringSelectMenuComponent(rating),
      new LabelBuilder()
        .setLabel('Комментарий')
        .setDescription('Кратко опишите опыт работы')
        .setTextInputComponent(comment),
    );
}

/** Complaint card sent to the separate moderation channel. */
export function buildReportCard({ review, reporterId, reason, info }, config = reviews) {
  const link = `https://discord.com/channels/${review.guild_id}/${review.channel_id}/${review.message_id}`;

  return new ContainerBuilder()
    .setAccentColor(config.reportColor ?? 0xed4245)
    .addTextDisplayComponents(text(`# ${config.emojis.report} Жалоба на отзыв`))
    .addTextDisplayComponents(
      text(
        [
          `**Отзыв:** \`${review.id}\` · ${info.stars} · ${info.value}/5`,
          `**Автор отзыва:** <@${review.author_id}>`,
          `**О ком отзыв:** <@${review.target_id}>`,
          `**Пожаловался:** <@${reporterId}>`,
        ].join('\n'),
      ),
    )
    .addTextDisplayComponents(text(`> ${review.comment.replace(/\n/g, '\n> ')}`))
    .addTextDisplayComponents(text(`**Причина:** ${reason}`))
    .addTextDisplayComponents(text(`[Перейти к отзыву](${link})`))
    .addActionRowComponents(
      new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId(REVIEW_IDS.delete(review.id))
          .setLabel('Удалить отзыв')
          .setEmoji('🗑️')
          .setStyle(ButtonStyle.Danger),
      ),
    );
}

export function buildReportModal(reviewId) {
  const reason = new TextInputBuilder()
    .setCustomId('reason')
    .setStyle(TextInputStyle.Paragraph)
    .setRequired(true)
    .setMaxLength(500)
    .setPlaceholder('Опишите, что не так с этим отзывом');

  return new ModalBuilder()
    .setCustomId(REVIEW_IDS.reportSubmit(reviewId))
    .setTitle('Жалоба на отзыв')
    .addLabelComponents(
      new LabelBuilder()
        .setLabel('Причина жалобы')
        .setDescription('Модерация увидит этот текст')
        .setTextInputComponent(reason),
    );
}
