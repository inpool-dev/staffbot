import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ChannelSelectMenuBuilder,
  ChannelType,
  EmbedBuilder,
  ModalBuilder,
  RoleSelectMenuBuilder,
  StringSelectMenuBuilder,
  StringSelectMenuOptionBuilder,
  TextInputBuilder,
  TextInputStyle,
} from 'discord.js';
import { SETTINGS, SETTINGS_BY_KEY, SETTING_GROUPS } from '../settings/schema.js';
import { formatSettingValue, getGuildSettings, ROLE_ID_KEYS } from '../settings/settingsService.js';

export const SETTINGS_IDS = {
  category: 'settings:category',
  group: (groupId) => `settings:group:${groupId}`,
  select: (groupId) => `settings:select:${groupId}`,
  channel: (key) => `settings:channel:${key}`,
  role: (key) => `settings:role:${key}`,
  modal: (key) => `settings:modal:${key}`,
  back: 'settings:back',
  reset: 'settings:reset',
  resetConfirm: 'settings:reset:confirm',
  resetCancel: 'settings:reset:cancel',
  publish: 'settings:publish',
  rulesPublish: 'settings:rulesPublish',
  reviewsPublish: 'settings:reviewsPublish',
  close: 'settings:close',
};

const CLOSE_EMBED = new EmbedBuilder()
  .setColor(0x95a5a6)
  .setDescription('Настройки закрыты.');

function groupById(groupId) {
  return SETTING_GROUPS.find((group) => group.id === groupId);
}

function settingsOfGroup(groupId) {
  return SETTINGS.filter((setting) => setting.group === groupId && !setting.hidden);
}

function shorten(value, limit = 100) {
  return value.length > limit ? `${value.slice(0, limit - 3)}...` : value;
}

const CHANNEL_TYPE_KEYS = new Map([
  ['voice_category_id', [ChannelType.GuildCategory]],
  ['voice_creator_channel_id', [ChannelType.GuildVoice]],
]);

function channelTypesForKey(key) {
  return CHANNEL_TYPE_KEYS.get(key) ?? [
    ChannelType.GuildText,
    ChannelType.GuildAnnouncement,
    ChannelType.GuildForum,
  ];
}

export function buildCategoriesEmbed(guildId) {
  const settings = getGuildSettings(guildId);

  return new EmbedBuilder()
    .setColor(0x7b2fc4)
    .setTitle('⚙️ Настройки бота')
    .setDescription('Выбери категорию в меню ниже. Значения сохраняются в SQLite.')
    .addFields(
      SETTING_GROUPS.map((group) => ({
        name: `${group.emoji} ${group.label}`,
        value: `${settingsOfGroup(group.id).length} настроек`,
        inline: true,
      })),
    )
    .setFooter({ text: `Guild ID: ${guildId}` });
}

export function buildCategorySelect() {
  const select = new StringSelectMenuBuilder()
    .setCustomId(SETTINGS_IDS.category)
    .setPlaceholder('Выбери категорию')
    .addOptions(
      SETTING_GROUPS.map((group) =>
        new StringSelectMenuOptionBuilder()
          .setLabel(group.label)
          .setValue(group.id)
          .setDescription(`${settingsOfGroup(group.id).length} настроек`)
          .setEmoji(group.emoji),
      ),
    );

  return new ActionRowBuilder().addComponents(select);
}

export function buildCategoriesView(guildId) {
  return {
    embeds: [buildCategoriesEmbed(guildId)],
    components: [buildCategorySelect(), buildSettingsButtons()],
  };
}

export function buildGroupEmbed(guildId, groupId) {
  const group = groupById(groupId);
  const settings = getGuildSettings(guildId);
  const lines = settingsOfGroup(groupId).map(
    (setting) =>
      `**${setting.label}:** ${formatSettingValue(setting, settings[setting.key])}`,
  );

  return new EmbedBuilder()
    .setColor(0x7b2fc4)
    .setTitle(`⚙️ ${group?.emoji ?? ''} ${group?.label ?? 'Настройки'}`)
    .setDescription('Выбери настройку в меню ниже.')
    .addFields({
      name: 'Текущие значения',
      value: lines.join('\n') || '*нет настроек*',
    })
    .setFooter({ text: `Guild ID: ${guildId}` });
}

export function buildGroupSelect(guildId, groupId) {
  const settings = getGuildSettings(guildId);

  const select = new StringSelectMenuBuilder()
    .setCustomId(SETTINGS_IDS.select(groupId))
    .setPlaceholder('Выбери настройку')
    .addOptions(
      settingsOfGroup(groupId).map((setting) =>
        new StringSelectMenuOptionBuilder()
          .setLabel(setting.label)
          .setValue(setting.key)
          .setDescription(shorten(formatSettingValue(setting, settings[setting.key])))
          .setEmoji(fieldEmoji(setting)),
      ),
    );

  return new ActionRowBuilder().addComponents(select);
}

function fieldEmoji(field) {
  if (field.type === 'channel') return '📁';
  if (field.type === 'boolean') return '🔘';
  if (field.type === 'role') return '🎭';
  if (ROLE_ID_KEYS.has(field.key)) return '🔐';
  return '📝';
}

export function buildRoleSelect(guildId, key) {
  const field = SETTINGS_BY_KEY.get(key);
  const settings = getGuildSettings(guildId);
  const current = settings[key] ?? '';
  const currentIds = current.split(',').map((id) => id.trim()).filter(Boolean);

  const select = new RoleSelectMenuBuilder()
    .setCustomId(SETTINGS_IDS.role(key))
    .setPlaceholder(field.label)
    .setMinValues(0)
    .setMaxValues(25);

  if (currentIds.length > 0) {
    select.setDefaultRoles(currentIds);
  }

  return new ActionRowBuilder().addComponents(select);
}

export function buildGroupView(guildId, groupId) {
  return {
    embeds: [buildGroupEmbed(guildId, groupId)],
    components: [
      buildGroupSelect(guildId, groupId),
      new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId(SETTINGS_IDS.back)
          .setLabel('К категориям')
          .setEmoji('↩️')
          .setStyle(ButtonStyle.Secondary),
      ),
    ],
  };
}

export function buildRoleSettingView(guildId, key) {
  const field = SETTINGS_BY_KEY.get(key);
  const settings = getGuildSettings(guildId);
  const current = settings[key] ?? '';
  const currentIds = current.split(',').map((id) => id.trim()).filter(Boolean);

  const embed = new EmbedBuilder()
    .setColor(0x7b2fc4)
    .setTitle(`🔐 ${field.label}`)
    .setDescription(
      [
        `Текущие роли: ${currentIds.length > 0 ? currentIds.map((id) => `<@&${id}>`).join(', ') : '*не заданы*'}`,
        '',
        'Выбери роли в меню ниже. Пустое значение = доступ всем.',
      ].join('\n'),
    )
    .setFooter({ text: `Guild ID: ${guildId}` });

  const select = new RoleSelectMenuBuilder()
    .setCustomId(SETTINGS_IDS.role(key))
    .setPlaceholder(field.label)
    .setMinValues(0)
    .setMaxValues(25);

  if (currentIds.length > 0) {
    select.setDefaultRoles(currentIds);
  }

  return {
    embeds: [embed],
    components: [
      new ActionRowBuilder().addComponents(select),
      new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId(SETTINGS_IDS.group(field.group))
          .setLabel('Назад к группе')
          .setEmoji('↩️')
          .setStyle(ButtonStyle.Secondary),
      ),
    ],
  };
}

export function buildSingleRoleView(guildId, key) {
  const field = SETTINGS_BY_KEY.get(key);
  const settings = getGuildSettings(guildId);
  const current = settings[key] ?? '';

  const embed = new EmbedBuilder()
    .setColor(0x7b2fc4)
    .setTitle(`🎭 ${field.label}`)
    .setDescription(
      [
        `Текущая роль: ${current ? `<@&${current}>` : '*не задана*'}`,
        '',
        'Выбери роль в меню ниже. Пустое значение = выключено.',
      ].join('\n'),
    )
    .setFooter({ text: `Guild ID: ${guildId}` });

  const select = new RoleSelectMenuBuilder()
    .setCustomId(SETTINGS_IDS.role(key))
    .setPlaceholder(field.label)
    .setMinValues(0)
    .setMaxValues(1);

  if (current) {
    select.setDefaultRoles([current]);
  }

  return {
    embeds: [embed],
    components: [
      new ActionRowBuilder().addComponents(select),
      new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId(SETTINGS_IDS.group(field.group))
          .setLabel('Назад к группе')
          .setEmoji('↩️')
          .setStyle(ButtonStyle.Secondary),
      ),
    ],
  };
}

export function buildSettingsButtons() {
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(SETTINGS_IDS.publish)
      .setLabel('Опубликовать welcome')
      .setEmoji('📣')
      .setStyle(ButtonStyle.Primary),
    new ButtonBuilder()
      .setCustomId(SETTINGS_IDS.rulesPublish)
      .setLabel('Опубликовать правила')
      .setEmoji('📜')
      .setStyle(ButtonStyle.Success),
    new ButtonBuilder()
      .setCustomId(SETTINGS_IDS.reviewsPublish)
      .setLabel('Панель отзывов')
      .setEmoji('⭐')
      .setStyle(ButtonStyle.Success),
    new ButtonBuilder()
      .setCustomId(SETTINGS_IDS.reset)
      .setLabel('Сбросить всё')
      .setEmoji('♻️')
      .setStyle(ButtonStyle.Danger),
    new ButtonBuilder()
      .setCustomId(SETTINGS_IDS.close)
      .setLabel('Закрыть')
      .setStyle(ButtonStyle.Secondary),
  );
}

export function buildChannelView(guildId, key) {
  const field = SETTINGS_BY_KEY.get(key);
  const settings = getGuildSettings(guildId);
  const current = settings[key];

  const embed = new EmbedBuilder()
    .setColor(0x5865f2)
    .setTitle(`📁 ${field.label}`)
    .setDescription(
      [
        `Текущее значение: ${formatSettingValue(field, current)}`,
        '',
        'Выбери канал в меню ниже. Канал, куда бот отправляет сообщения, меняется здесь.',
      ].join('\n'),
    );

  const channelSelect = new ChannelSelectMenuBuilder()
    .setCustomId(SETTINGS_IDS.channel(key))
    .setPlaceholder(field.label)
    .setChannelTypes(...channelTypesForKey(key))
    .setMinValues(1)
    .setMaxValues(1);

  if (current) {
    channelSelect.setDefaultChannels([current]);
  }

  const row = new ActionRowBuilder().addComponents(channelSelect);
  const back = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(SETTINGS_IDS.group(field.group))
      .setLabel('Назад')
      .setEmoji('↩️')
      .setStyle(ButtonStyle.Secondary),
  );

  return { embeds: [embed], components: [row, back] };
}

export function buildTextModal(field, currentValue) {
  const input = new TextInputBuilder()
    .setCustomId('value')
    .setLabel(field.label.slice(0, 45))
    .setStyle(field.maxLength > 100 ? TextInputStyle.Paragraph : TextInputStyle.Short)
    .setRequired(false)
    .setMaxLength(Math.min(field.maxLength ?? 300, 4000));

  if (currentValue) {
    input.setValue(currentValue.slice(0, Math.min(field.maxLength ?? 300, 4000)));
  }

  if (field.hint) {
    input.setPlaceholder(field.hint.slice(0, 100));
  }

  return new ModalBuilder()
    .setCustomId(SETTINGS_IDS.modal(field.key))
    .setTitle(`Настройка: ${field.label}`.slice(0, 45))
    .addComponents(new ActionRowBuilder().addComponents(input));
}

export function buildResetConfirmView(guildId) {
  const embed = new EmbedBuilder()
    .setColor(0xed4245)
    .setTitle('♻️ Сбросить все настройки?')
    .setDescription('Все значения этой гильдии вернутся к стандартным. Действие необратимо.');

  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(SETTINGS_IDS.resetConfirm)
      .setLabel('Да, сбросить')
      .setStyle(ButtonStyle.Danger),
    new ButtonBuilder()
      .setCustomId(SETTINGS_IDS.resetCancel)
      .setLabel('Отмена')
      .setStyle(ButtonStyle.Secondary),
  );

  return { embeds: [embed], components: [row] };
}

export function buildClosedView() {
  return { embeds: [CLOSE_EMBED], components: [] };
}
