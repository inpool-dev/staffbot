import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
  LabelBuilder,
  ModalBuilder,
  RoleSelectMenuBuilder,
  StringSelectMenuBuilder,
  StringSelectMenuOptionBuilder,
  TextInputBuilder,
  TextInputStyle,
  UserSelectMenuBuilder,
} from 'discord.js';

export const WARN_IDS = {
  users: 'warn:users',
  roles: 'warn:roles',
  next: 'warn:next',
  clear: 'warn:clear',
  submit: 'warn:submit',
  pick: (userId) => `warn:pick:${userId}`,
  removeSelected: 'warn:removeSelected',
  removeAll: (userId) => `warn:removeAll:${userId}`,
  removeSubmit: 'warn:removeSubmit',
  handle: (alertId) => `warn:handle:${alertId}`,
  period: (userId) => `warn:period:${userId}`,
  page: (scope, page, userId) => `warn:page:${scope}:${page}:${userId}`,
};

export const HISTORY_SCOPES = [
  { value: 'active', label: 'Текущие варны', emoji: '⚠️' },
  { value: 'all', label: 'История за всё время', emoji: '🗂️' },
  { value: 'month', label: 'История за месяц', emoji: '📅' },
  { value: 'week', label: 'История за неделю', emoji: '🗓️' },
];

const SCOPE_DAYS = { week: 7, month: 30 };

export const WARN_TYPES = [
  { value: 'warn', label: 'Warn', weight: 1, emoji: '⚠️' },
  { value: 'half', label: '0.5', weight: 0.5, emoji: '🟡' },
];

export function warnType(value) {
  return WARN_TYPES.find((type) => type.value === value) ?? WARN_TYPES[0];
}

export function typeLabel(weight) {
  return Number(weight) >= 1 ? 'Warn' : '0.5';
}

function quote(value, limit = 1000) {
  return `> ${String(value ?? '—').slice(0, limit).replace(/\n/g, '\n> ')}`;
}

function toDate(value) {
  const raw = value ? String(value).replace(' ', 'T') : new Date().toISOString();
  const date = new Date(raw.endsWith('Z') ? raw : `${raw}Z`);

  return Number.isNaN(date.getTime()) ? new Date() : date;
}

function stamp(value) {
  return `<t:${Math.floor(toDate(value).getTime() / 1000)}:f>`;
}

function plainDate(value) {
  return toDate(value).toISOString().slice(0, 16).replace('T', ' ');
}

export function buildWarnPanel(draft) {
  const users = [...draft.users];
  const roles = [...draft.roles];

  const embed = new EmbedBuilder()
    .setColor(0xe74c3c)
    .setTitle('⚠️ Выдача варнов')
    .setDescription(
      [
        'Выбери участников и/или роли, затем нажми **Далее**.',
        '',
        'Роли добавляют всех своих участников. Боты исключаются автоматически.',
      ].join('\n'),
    )
    .addFields(
      {
        name: `👤 Пользователи (${users.length})`,
        value: users.length ? users.map((id) => `<@${id}>`).join(', ') : '*не выбраны*',
      },
      {
        name: `🎭 Роли (${roles.length})`,
        value: roles.length ? roles.map((id) => `<@&${id}>`).join(', ') : '*не выбраны*',
      },
    )
    .setFooter({ text: 'Максимум 25 участников за раз' });

  const userSelect = new UserSelectMenuBuilder()
    .setCustomId(WARN_IDS.users)
    .setPlaceholder('Выбери участников')
    .setMinValues(0)
    .setMaxValues(10);

  if (users.length) {
    userSelect.setDefaultUsers(users.slice(0, 10));
  }

  const roleSelect = new RoleSelectMenuBuilder()
    .setCustomId(WARN_IDS.roles)
    .setPlaceholder('Выбери роли')
    .setMinValues(0)
    .setMaxValues(5);

  if (roles.length) {
    roleSelect.setDefaultRoles(roles.slice(0, 5));
  }

  const buttons = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(WARN_IDS.next)
      .setLabel('Далее')
      .setEmoji('➡️')
      .setStyle(ButtonStyle.Primary),
    new ButtonBuilder()
      .setCustomId(WARN_IDS.clear)
      .setLabel('Сбросить')
      .setEmoji('♻️')
      .setStyle(ButtonStyle.Secondary),
  );

  return {
    embeds: [embed],
    components: [
      new ActionRowBuilder().addComponents(userSelect),
      new ActionRowBuilder().addComponents(roleSelect),
      buttons,
    ],
  };
}

export function buildWarnModal() {
  const type = new StringSelectMenuBuilder()
    .setCustomId('type')
    .setPlaceholder('Тип варна')
    .addOptions(
      WARN_TYPES.map((item) =>
        new StringSelectMenuOptionBuilder()
          .setLabel(item.label)
          .setValue(item.value)
          .setEmoji(item.emoji),
      ),
    );

  const amount = new TextInputBuilder()
    .setCustomId('amount')
    .setStyle(TextInputStyle.Short)
    .setRequired(true)
    .setMinLength(1)
    .setMaxLength(2)
    .setValue('1')
    .setPlaceholder('Сколько варнов выдать (1–10)');

  const reason = new TextInputBuilder()
    .setCustomId('reason')
    .setStyle(TextInputStyle.Paragraph)
    .setRequired(true)
    .setMinLength(3)
    .setMaxLength(500)
    .setPlaceholder('Причина наказания');

  return new ModalBuilder()
    .setCustomId(WARN_IDS.submit)
    .setTitle('⚠️ Выдача варна')
    .addLabelComponents(
      new LabelBuilder()
        .setLabel('Тип')
        .setDescription('Warn или 0.5')
        .setStringSelectMenuComponent(type),
      new LabelBuilder()
        .setLabel('Количество')
        .setDescription('Сколько варнов выдать каждому')
        .setTextInputComponent(amount),
      new LabelBuilder()
        .setLabel('Причина')
        .setDescription('Обязательно')
        .setTextInputComponent(reason),
    );
}

export function buildWarnLogCard({
  targetId,
  moderatorId,
  weight,
  amount,
  reason,
  ids,
  avatarUrl,
  createdAt,
}) {
  const embed = new EmbedBuilder()
    .setColor(Number(weight) >= 1 ? 0xed4245 : 0xf1c40f)
    .setTitle('🔴 Выговор выдан')
    .setDescription(`**Сотрудник:** <@${targetId}>`)
    .addFields(
      { name: '⚠️ Тип', value: typeLabel(weight) },
      { name: '📌 Количество', value: String(amount) },
      { name: '📝 Причина выговора', value: quote(reason) },
      { name: '🔒 Выдал', value: `<@${moderatorId}>` },
    )
    .setFooter({ text: `Warn ID: ${ids.join(', ')}` })
    .setTimestamp(toDate(createdAt));

  if (avatarUrl) {
    embed.setThumbnail(avatarUrl);
  }

  return embed;
}

export function buildWarnRemovedCard({
  targetId,
  weight,
  reason,
  removedBy,
  removeReason,
  warnId,
  avatarUrl,
}) {
  const embed = new EmbedBuilder()
    .setColor(0x2ecc71)
    .setTitle('🟢 Выговор снят')
    .setDescription(`**Сотрудник:** <@${targetId}>`)
    .addFields(
      { name: '⚠️ Тип', value: typeLabel(weight) },
      { name: '📝 Причина выговора', value: quote(reason) },
      { name: '📝 Причина снятия', value: quote(removeReason) },
      { name: '🔒 Снял', value: `<@${removedBy}>` },
    )
    .setFooter({ text: `Warn ID: ${warnId}` })
    .setTimestamp();

  if (avatarUrl) {
    embed.setThumbnail(avatarUrl);
  }

  return embed;
}

export function buildWarnThresholdAlert({
  alertId,
  targetId,
  warns,
  count,
  warnCount,
  halfCount,
  avatarUrl,
}) {
  const embed = new EmbedBuilder()
    .setColor(0xed4245)
    .setTitle('🔴 Достигнуто 3 выговора')
    .setDescription(
      [
        `**Сотрудник:** <@${targetId}>`,
        `**Warn:** ${warnCount} · **0.5:** ${halfCount} · **Всего:** ${count}`,
      ].join('\n'),
    )
    .setFooter({ text: 'Требуется решение модератора' })
    .setTimestamp();

  if (warns.length) {
    embed.addFields({
      name: '📋 Активные выговоры',
      value: warns
        .slice(0, 10)
        .map(
          (warn) =>
            `\`#${warn.id}\` · ${typeLabel(warn.weight)} · <@${warn.moderator_id}>\n> ${warn.reason.slice(0, 100)}`,
        )
        .join('\n')
        .slice(0, 1024),
    });
  }

  if (avatarUrl) {
    embed.setThumbnail(avatarUrl);
  }

  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(WARN_IDS.handle(alertId))
      .setLabel('Обработать')
      .setEmoji('✅')
      .setStyle(ButtonStyle.Success),
  );

  return { embeds: [embed], components: [row] };
}

export function buildWarnBatchRemovedCard({
  targetId,
  warns,
  removedBy,
  reason,
  count,
  warnCount,
  halfCount,
  avatarUrl,
}) {
  const full = warns.filter((warn) => Number(warn.weight) >= 1).length;
  const half = warns.length - full;

  const breakdown = [
    full ? `${full} × Warn` : null,
    half ? `${half} × 0.5` : null,
  ]
    .filter(Boolean)
    .join(' · ');

  const embed = new EmbedBuilder()
    .setColor(0x2ecc71)
    .setTitle('🟢 Выговоры сняты')
    .setDescription(`**Сотрудник:** <@${targetId}>`)
    .addFields(
      { name: '🧹 Снято', value: breakdown || String(warns.length) },
      { name: '📝 Причина снятия', value: quote(reason) },
      { name: '🔒 Снял', value: `<@${removedBy}>` },
      {
        name: '📋 Снятые выговоры',
        value: warns
          .map((warn) => `\`#${warn.id}\` · ${typeLabel(warn.weight)} · ${stamp(warn.created_at)}`)
          .join('\n')
          .slice(0, 1024),
      },
      { name: '📊 Осталось', value: `Warn: ${warnCount} · 0.5: ${halfCount} · Всего: ${count}` },
    )
    .setFooter({ text: 'Массовое снятие' })
    .setTimestamp();

  if (avatarUrl) {
    embed.setThumbnail(avatarUrl);
  }

  return embed;
}

export function buildWarnManageView({ userId, warns, count, warnCount, halfCount, selectedIds = [] }) {
  const embed = new EmbedBuilder()
    .setColor(count ? 0xed4245 : 0x2ecc71)
    .setTitle('🛠️ Варны участника')
    .setDescription(
      [
        `**Участник:** <@${userId}>`,
        `**Warn:** ${warnCount} · **0.5:** ${halfCount} · **Всего:** ${count}`,
        '',
        count
          ? 'Выбери один или несколько варнов, затем нажми «Снять выбранные».'
          : 'Активных варнов нет.',
      ].join('\n'),
    );

  if (warns.length) {
    embed.addFields({
      name: 'Список',
      value: warns
        .map(
          (warn) =>
            `${selectedIds.includes(warn.id) ? '➡️' : '•'} \`#${warn.id}\` · ${typeLabel(warn.weight)} · ${stamp(warn.created_at)} · <@${warn.moderator_id}>\n> ${warn.reason.slice(0, 120)}`,
        )
        .join('\n')
        .slice(0, 1024),
    });
  }

  const components = [];

  if (warns.length) {
    const select = new StringSelectMenuBuilder()
      .setCustomId(WARN_IDS.pick(userId))
      .setPlaceholder('Выбери варны')
      .setMinValues(1)
      .setMaxValues(Math.min(25, warns.length))
      .addOptions(
        warns.slice(0, 25).map((warn) =>
          new StringSelectMenuOptionBuilder()
            .setLabel(`#${warn.id} · ${typeLabel(warn.weight)} · ${plainDate(warn.created_at)}`)
            .setValue(String(warn.id))
            .setDescription(warn.reason.slice(0, 100))
            .setEmoji(warn.weight >= 1 ? '⚠️' : '🟡')
            .setDefault(selectedIds.includes(warn.id)),
        ),
      );

    components.push(new ActionRowBuilder().addComponents(select));

    const buttons = [];

    if (selectedIds.length) {
      buttons.push(
        new ButtonBuilder()
          .setCustomId(WARN_IDS.removeSelected)
          .setLabel(`Снять выбранные (${selectedIds.length})`)
          .setEmoji('🗑️')
          .setStyle(ButtonStyle.Danger),
      );
    }

    buttons.push(
      new ButtonBuilder()
        .setCustomId(WARN_IDS.removeAll(userId))
        .setLabel(`Снять все (${count})`)
        .setEmoji('🧹')
        .setStyle(ButtonStyle.Secondary),
    );

    components.push(new ActionRowBuilder().addComponents(buttons));
  }

  return { embeds: [embed], components };
}

export function buildRemoveReasonModal(count = 1) {
  const reason = new TextInputBuilder()
    .setCustomId('reason')
    .setStyle(TextInputStyle.Paragraph)
    .setRequired(true)
    .setMinLength(3)
    .setMaxLength(300)
    .setPlaceholder('Причина снятия');

  return new ModalBuilder()
    .setCustomId(WARN_IDS.removeSubmit)
    .setTitle(`🗑️ Снятие варнов: ${count}`)
    .addLabelComponents(
      new LabelBuilder().setLabel('Причина снятия').setTextInputComponent(reason),
    );
}

export function filterWarnsByScope(warns, scope) {
  const days = SCOPE_DAYS[scope];

  if (!days) {
    return warns;
  }

  const cutoff = Date.now() - days * 24 * 60 * 60 * 1000;

  return warns.filter((warn) => toDate(warn.created_at).getTime() >= cutoff);
}

function historyLine(warn) {
  const active = warn.status === 'active';
  const head = `${active ? '⚠️' : '🗑️'} \`#${warn.id}\` · ${typeLabel(warn.weight)} · ${stamp(warn.created_at)} · <@${warn.moderator_id}>`;
  const body = `> ${String(warn.reason ?? '—').slice(0, 90)}`;

  if (active) {
    return `${head}\n${body}`;
  }

  const removal = `> 🔒 <@${warn.removed_by ?? '—'}>: ${String(warn.remove_reason ?? '—').slice(0, 60)}`;

  return `~~${head}~~\n${body}\n${removal}`;
}

export function buildWarnsView({
  userId,
  allWarns,
  count,
  scope = 'active',
  page = 0,
  pageSize = 5,
  avatarUrl = null,
}) {
  const active = allWarns.filter((warn) => warn.status === 'active');
  const warnCount = active.filter((warn) => Number(warn.weight) >= 1).length;
  const halfCount = active.length - warnCount;

  const embed = new EmbedBuilder()
    .setColor(count ? 0xed4245 : 0x2ecc71)
    .setTitle('📋 Варны участника')
    .setDescription(`**Сотрудник:** <@${userId}>`)
    .addFields(
      { name: '⚠️ Warn', value: `${warnCount}/3`, inline: true },
      { name: '🟡 0.5', value: `${halfCount}/3`, inline: true },
    );

  if (avatarUrl) {
    embed.setThumbnail(avatarUrl);
  }

  let pages = 1;
  let safePage = 0;

  if (scope === 'active') {
    if (active.length) {
      embed.addFields({
        name: `⚠️ Активные выговоры (${active.length})`,
        value: active
          .slice(0, 12)
          .map(
            (warn) =>
              `\`#${warn.id}\` · ${typeLabel(warn.weight)} · ${stamp(warn.created_at)} · <@${warn.moderator_id}>\n> ${String(warn.reason ?? '—').slice(0, 100)}`,
          )
          .join('\n')
          .slice(0, 1024),
      });
    } else {
      embed.addFields({ name: 'Активные выговоры', value: 'Активных варнов нет.' });
    }
  } else {
    const scopeMeta = HISTORY_SCOPES.find((item) => item.value === scope) ?? HISTORY_SCOPES[1];
    const entries = filterWarnsByScope(allWarns, scope);

    pages = Math.max(1, Math.ceil(entries.length / pageSize));
    safePage = Math.min(Math.max(0, page), pages - 1);

    const slice = entries.slice(safePage * pageSize, safePage * pageSize + pageSize);

    embed.addFields({
      name: `${scopeMeta.emoji} ${scopeMeta.label} (${entries.length})`,
      value: slice.length
        ? slice.map(historyLine).join('\n').slice(0, 1024)
        : 'За этот период записей нет.',
    });

    embed.setFooter({ text: `Страница ${safePage + 1} из ${pages}` });
  }

  const select = new StringSelectMenuBuilder()
    .setCustomId(WARN_IDS.period(userId))
    .setPlaceholder('Выбери период истории')
    .addOptions(
      HISTORY_SCOPES.map((item) =>
        new StringSelectMenuOptionBuilder()
          .setLabel(item.label)
          .setValue(item.value)
          .setEmoji(item.emoji)
          .setDefault(item.value === scope),
      ),
    );

  const components = [new ActionRowBuilder().addComponents(select)];

  if (scope !== 'active' && pages > 1) {
    components.push(
      new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId(WARN_IDS.page(scope, safePage - 1, userId))
          .setLabel('Назад')
          .setEmoji('⬅️')
          .setStyle(ButtonStyle.Secondary)
          .setDisabled(safePage === 0),
        new ButtonBuilder()
          .setCustomId(WARN_IDS.page(scope, safePage + 1, userId))
          .setLabel('Вперёд')
          .setEmoji('➡️')
          .setStyle(ButtonStyle.Secondary)
          .setDisabled(safePage >= pages - 1),
      ),
    );
  }

  return { embeds: [embed], components };
}
