import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ChannelSelectMenuBuilder,
  ChannelType,
  EmbedBuilder,
  ModalBuilder,
  StringSelectMenuBuilder,
  StringSelectMenuOptionBuilder,
  TextInputBuilder,
  TextInputStyle,
} from 'discord.js';
import { steamProfileUrl } from '../utils/steam.js';

export const GIVEAWAY_IDS = {
  draftTitle: 'giveaway:draftTitle',
  draftDescription: 'giveaway:draftDescription',
  draftPrizes: 'giveaway:draftPrizes',
  draftDuration: 'giveaway:draftDuration',
  draftChannel: 'giveaway:draftChannel',
  titleModal: 'giveaway:titleModal',
  descriptionModal: 'giveaway:descriptionModal',
  prizesModal: 'giveaway:prizesModal',
  durationModal: 'giveaway:durationModal',
  publish: 'giveaway:publish',
  draftReset: 'giveaway:draftReset',
  join: (id) => `giveaway:join:${id}`,
  steamButton: (id) => `giveaway:steam:${id}`,
  steamModal: (id) => `giveaway:steamModal:${id}`,
  steamProfile: 'giveaway:steamProfile',
  entries: (id) => `giveaway:entries:${id}`,
  prizes: (id) => `giveaway:prizes:${id}`,
  addPrize: (id) => `giveaway:addPrize:${id}`,
  prizeModal: (id) => `giveaway:prizeModal:${id}`,
  removePrize: (id) => `giveaway:removePrize:${id}`,
  finish: (id) => `giveaway:finish:${id}`,
  reroll: (id) => `giveaway:reroll:${id}`,
};

const PURPLE = 0x7b2fc4;
const GREEN = 0x57f287;

function truncate(value, limit) {
  return value.length > limit ? `${value.slice(0, limit - 3)}...` : value;
}

function prizeList(prizes) {
  if (prizes.length === 0) {
    return '—';
  }
  return truncate(prizes.map((prize, index) => `${index + 1}. ${prize.name}`).join('\n'), 1024);
}

function toTimestamp(value) {
  if (!value) {
    return Number.NaN;
  }
  return Date.parse(value.includes('T') ? value : `${value.replace(' ', 'T')}Z`);
}

function endValue(giveaway) {
  if (giveaway.status !== 'active') {
    return 'Завершён';
  }
  const timestamp = Math.floor(toTimestamp(giveaway.ends_at) / 1000);
  return `<t:${timestamp}:R> (<t:${timestamp}:f>)`;
}

function durationValue(giveaway) {
  const start = toTimestamp(giveaway.created_at);
  const end = toTimestamp(giveaway.ends_at);
  const minutes = Math.max(0, Math.round((end - start) / 60_000));

  if (minutes >= 1440) {
    const days = Math.floor(minutes / 1440);
    const hours = Math.floor((minutes % 1440) / 60);
    return hours > 0 ? `${days} д ${hours} ч` : `${days} д`;
  }

  if (minutes >= 60) {
    const hours = Math.floor(minutes / 60);
    const rest = minutes % 60;
    return rest > 0 ? `${hours} ч ${rest} мин` : `${hours} ч`;
  }

  return `${minutes} мин`;
}

export function buildGiveawayEmbed(giveaway, { prizes = [], entriesCount = 0, winners = [] } = {}) {
  const embed = new EmbedBuilder()
    .setColor(giveaway.status === 'active' ? PURPLE : GREEN)
    .setTitle(`🎁 ${giveaway.title}`)
    .setDescription(truncate(giveaway.description || 'Нажми «Участвовать», чтобы попробовать удачу!', 4096))
    .addFields(
      { name: '📦 Призы', value: prizeList(prizes), inline: false },
      { name: '🏆 Победителей', value: String(prizes.length || giveaway.winners_count || 1), inline: true },
      { name: '👥 Участников', value: String(entriesCount), inline: true },
      { name: '⏱️ Длительность', value: durationValue(giveaway), inline: true },
      { name: '⏰ Окончание', value: endValue(giveaway), inline: true },
    )
    .setFooter({ text: `Розыгрыш #${giveaway.id} • Для участия нужен SteamID` });

  if (winners.length > 0) {
    embed.addFields({
      name: '🎉 Победители',
      value: truncate(
        winners
          .map(
            (winner) =>
              `${winner.position}. <@${winner.user_id}> — **${winner.prize}**\nSteam: \`${winner.steam_id}\``,
          )
          .join('\n'),
        1024,
      ),
      inline: false,
    });
  }

  return embed;
}

export function buildGiveawayComponents(giveaway, { entriesCount = 0 } = {}) {
  if (giveaway.status !== 'active') {
    return [
      new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId(GIVEAWAY_IDS.reroll(giveaway.id))
          .setLabel('Перерозыгрыш')
          .setEmoji('🔁')
          .setStyle(ButtonStyle.Secondary),
      ),
    ];
  }

  return [
    new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(GIVEAWAY_IDS.join(giveaway.id))
        .setLabel('Участвовать')
        .setEmoji('🎉')
        .setStyle(ButtonStyle.Primary),
    ),
  ];
}

export function buildDraftPanel(draft) {
  const embed = new EmbedBuilder()
    .setColor(PURPLE)
    .setTitle('🎁 Настройка розыгрыша')
    .setDescription(
      [
        'Заполни поля кнопками ниже, выбери канал и нажми **Опубликовать**.',
        'Сколько призов — столько победителей, каждый приз получает отдельный игрок.',
      ].join('\n'),
    )
    .addFields(
      { name: '📝 Название', value: draft.title || '*не задано*', inline: false },
      { name: '📄 Описание', value: draft.description || '*не задано*', inline: false },
      {
        name: '📦 Призы',
        value: draft.prizes.length
          ? truncate(draft.prizes.map((prize, index) => `${index + 1}. ${prize}`).join('\n'), 1024)
          : '*не добавлены*',
        inline: false,
      },
      { name: '⏱️ Длительность', value: `${draft.durationMinutes} мин`, inline: true },
      { name: '📢 Канал', value: draft.channelId ? `<#${draft.channelId}>` : '*не выбран*', inline: true },
    )
    .setFooter({ text: 'Настройки хранятся до публикации или сброса' });

  const channelSelect = new ChannelSelectMenuBuilder()
    .setCustomId(GIVEAWAY_IDS.draftChannel)
    .setPlaceholder('Канал публикации')
    .setChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)
    .setMinValues(1)
    .setMaxValues(1);

  if (draft.channelId) {
    channelSelect.setDefaultChannels([draft.channelId]);
  }

  const editRow = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(GIVEAWAY_IDS.draftTitle)
      .setLabel('Название')
      .setEmoji('📝')
      .setStyle(ButtonStyle.Secondary),
    new ButtonBuilder()
      .setCustomId(GIVEAWAY_IDS.draftDescription)
      .setLabel('Описание')
      .setEmoji('📄')
      .setStyle(ButtonStyle.Secondary),
    new ButtonBuilder()
      .setCustomId(GIVEAWAY_IDS.draftPrizes)
      .setLabel('Призы')
      .setEmoji('📦')
      .setStyle(ButtonStyle.Secondary),
    new ButtonBuilder()
      .setCustomId(GIVEAWAY_IDS.draftDuration)
      .setLabel('Длительность')
      .setEmoji('⏱️')
      .setStyle(ButtonStyle.Secondary),
  );

  const actionRow = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(GIVEAWAY_IDS.publish)
      .setLabel('Опубликовать')
      .setEmoji('🚀')
      .setStyle(ButtonStyle.Primary),
    new ButtonBuilder()
      .setCustomId(GIVEAWAY_IDS.draftReset)
      .setLabel('Сбросить')
      .setEmoji('♻️')
      .setStyle(ButtonStyle.Secondary),
  );

  return {
    embeds: [embed],
    components: [
      new ActionRowBuilder().addComponents(channelSelect),
      editRow,
      actionRow,
    ],
  };
}

const DRAFT_MODALS = {
  title: {
    customId: GIVEAWAY_IDS.titleModal,
    title: 'Название розыгрыша',
    label: 'Название',
    style: TextInputStyle.Short,
    maxLength: 100,
    required: true,
  },
  description: {
    customId: GIVEAWAY_IDS.descriptionModal,
    title: 'Описание розыгрыша',
    label: 'Описание',
    style: TextInputStyle.Paragraph,
    maxLength: 500,
    required: false,
  },
  prizes: {
    customId: GIVEAWAY_IDS.prizesModal,
    title: 'Призы розыгрыша',
    label: 'Призы, по одному на строку',
    style: TextInputStyle.Paragraph,
    maxLength: 1000,
    required: false,
    placeholder: 'AK-47 | Redline\n1000 рублей\n...',
  },
  duration: {
    customId: GIVEAWAY_IDS.durationModal,
    title: 'Длительность розыгрыша',
    label: 'Длительность, минут',
    style: TextInputStyle.Short,
    maxLength: 5,
    required: true,
  },
};

export function buildDraftModal(field, draft) {
  const config = DRAFT_MODALS[field];

  if (!config) {
    throw new Error(`Неизвестное поле: ${field}`);
  }

  const value =
    field === 'prizes'
      ? draft.prizes.join('\n')
      : field === 'duration'
        ? String(draft.durationMinutes)
        : draft[field] ?? '';

  const input = new TextInputBuilder()
    .setCustomId('value')
    .setLabel(config.label)
    .setStyle(config.style)
    .setRequired(config.required)
    .setMaxLength(config.maxLength);

  if (value) {
    input.setValue(value.slice(0, config.maxLength));
  }

  if (config.placeholder) {
    input.setPlaceholder(config.placeholder);
  }

  return new ModalBuilder()
    .setCustomId(config.customId)
    .setTitle(config.title)
    .addComponents(new ActionRowBuilder().addComponents(input));
}

export function buildSteamModal(customId, title = 'Привязка SteamID') {
  const input = new TextInputBuilder()
    .setCustomId('steam')
    .setLabel('SteamID или ссылка на профиль')
    .setStyle(TextInputStyle.Short)
    .setPlaceholder('76561198000000000 / STEAM_0:1:123 / профиль Steam')
    .setRequired(true)
    .setMaxLength(120);

  return new ModalBuilder()
    .setCustomId(customId)
    .setTitle(title.slice(0, 45))
    .addComponents(new ActionRowBuilder().addComponents(input));
}

export function buildPrizeModal(giveawayId) {
  const input = new TextInputBuilder()
    .setCustomId('prize')
    .setLabel('Название приза')
    .setStyle(TextInputStyle.Short)
    .setRequired(true)
    .setMaxLength(100);

  return new ModalBuilder()
    .setCustomId(GIVEAWAY_IDS.prizeModal(giveawayId))
    .setTitle('Добавить приз')
    .addComponents(new ActionRowBuilder().addComponents(input));
}

export function buildEntriesEmbed(giveaway, entries) {
  const lines = entries.length
    ? entries
        .slice(0, 40)
        .map((entry, index) => `${index + 1}. <@${entry.user_id}> — \`${entry.steam_id}\``)
        .join('\n')
    : 'Пока никто не участвует.';

  return new EmbedBuilder()
    .setColor(PURPLE)
    .setTitle(`👥 Участники — ${giveaway.title}`)
    .setDescription(truncate(lines, 4096))
    .setFooter({
      text: entries.length > 40 ? `Показаны первые 40 из ${entries.length}` : `Всего: ${entries.length}`,
    });
}

export function buildPrizeManagerView(giveaway, prizes) {
  const embed = new EmbedBuilder()
    .setColor(PURPLE)
    .setTitle(`📦 Призы — ${giveaway.title}`)
    .setDescription(prizes.length ? prizeList(prizes) : 'Призов пока нет. Добавь первый.');

  const components = [];

  if (prizes.length > 0) {
    const select = new StringSelectMenuBuilder()
      .setCustomId(GIVEAWAY_IDS.removePrize(giveaway.id))
      .setPlaceholder('Удалить приз')
      .addOptions(
        prizes.slice(0, 25).map((prize) =>
          new StringSelectMenuOptionBuilder()
            .setLabel(truncate(prize.name, 100))
            .setValue(String(prize.id))
            .setEmoji('🗑️'),
        ),
      );

    components.push(new ActionRowBuilder().addComponents(select));
  }

  components.push(
    new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(GIVEAWAY_IDS.addPrize(giveaway.id))
        .setLabel('Добавить приз')
        .setEmoji('➕')
        .setStyle(ButtonStyle.Primary),
    ),
  );

  return { embeds: [embed], components };
}

export function buildSteamView(account) {
  const embed = new EmbedBuilder()
    .setColor(PURPLE)
    .setTitle('🎮 SteamID привязан')
    .setDescription(
      [
        `SteamID64: \`${account.steam_id}\``,
        `Профиль: ${steamProfileUrl(account.steam_id)}`,
      ].join('\n'),
    );

  return { embeds: [embed] };
}
