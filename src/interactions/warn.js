import { EmbedBuilder, MessageFlags } from 'discord.js';
import { hasAccess } from '../core/access.js';
import { warnRepository } from '../database/warnRepository.js';
import { issueWarns, removeWarns } from '../services/warnService.js';
import {
  buildRemoveReasonModal,
  buildWarnManageView,
  buildWarnModal,
  buildWarnPanel,
  buildWarnsView,
  warnType,
} from '../ui/warnView.js';

const drafts = new Map();
const selections = new Map();
const MAX_TARGETS = 25;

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

function keyOf(guildId, userId) {
  return `${guildId}:${userId}`;
}

async function memberAvatar(interaction, userId) {
  if (!userId) {
    return null;
  }

  const member = await interaction.guild?.members.fetch(userId).catch(() => null);

  return member?.displayAvatarURL({ size: 128 }) ?? null;
}

function getDraft(guildId, userId) {
  const key = keyOf(guildId, userId);
  let draft = drafts.get(key);

  if (!draft) {
    draft = { users: new Set(), roles: new Set() };
    drafts.set(key, draft);
  }

  return draft;
}

async function resolveTargets(guild, draft, issuerId) {
  const ids = new Set(draft.users);

  if (draft.roles.size) {
    await guild.members.fetch().catch((error) => {
      throw new Error(
        `Не удалось получить участников ролей. Включи SERVER MEMBERS INTENT в Developer Portal. (${error.message})`,
      );
    });

    for (const roleId of draft.roles) {
      const role = guild.roles.cache.get(roleId);

      if (!role) {
        continue;
      }

      role.members.forEach((member) => ids.add(member.id));
    }
  }

  const targets = [];

  for (const id of ids) {
    if (id === issuerId) {
      continue;
    }

    const member =
      guild.members.cache.get(id) ?? (await guild.members.fetch(id).catch(() => null));

    if (!member || member.user.bot) {
      continue;
    }

    targets.push(member);
  }

  return targets;
}

async function openManage(interaction, userId, selectedIds = [], mode = 'reply') {
  const warns = warnRepository.activeByUser(interaction.guildId, userId);
  const counts = warnRepository.counts(interaction.guildId, userId);
  const view = buildWarnManageView({ userId, warns, ...counts, selectedIds });

  if (mode === 'update') {
    await interaction.update(view);
    return;
  }

  if (mode === 'edit') {
    await interaction.editReply(view);
    return;
  }

  await interaction.reply({ ...view, flags: MessageFlags.Ephemeral });
}

async function handleSubmit(interaction) {
  const type = warnType(interaction.fields.getStringSelectValues('type')[0]);
  const amount = Number.parseInt(interaction.fields.getTextInputValue('amount'), 10);
  const reason = interaction.fields.getTextInputValue('reason').trim();

  if (!Number.isInteger(amount) || amount < 1 || amount > 10) {
    throw new Error('Количество — целое число от 1 до 10.');
  }

  if (reason.length < 3) {
    throw new Error('Причина слишком короткая.');
  }

  const draft = getDraft(interaction.guildId, interaction.user.id);
  const targets = await resolveTargets(interaction.guild, draft, interaction.user.id);

  if (targets.length === 0) {
    throw new Error('Не выбрано ни одного участника.');
  }

  if (targets.length > MAX_TARGETS) {
    throw new Error(`Слишком много участников: ${targets.length}. Максимум ${MAX_TARGETS}.`);
  }

  await interaction.deferReply({ flags: MessageFlags.Ephemeral });

  const lines = [];

  for (const member of targets) {
    const result = await issueWarns(interaction.client, interaction.guildId, {
      targetId: member.id,
      moderatorId: interaction.user.id,
      weight: type.weight,
      amount,
      reason,
    });

    lines.push(
      `<@${member.id}> — Warn ${result.warnCount} · 0.5 ${result.halfCount}`,
    );
  }

  drafts.delete(keyOf(interaction.guildId, interaction.user.id));

  await interaction.editReply({
    content: [`✅ Варны выданы: **${targets.length}** участник(ов)`, ...lines.slice(0, 20)].join('\n'),
  });
}

export default {
  prefix: 'warn',

  async execute(client, interaction) {
    if (!interaction.inGuild()) {
      return respondError(interaction, new Error('Работает только на сервере.'));
    }

    const [, action, argument] = interaction.customId.split(':');

    try {
      switch (action) {
        case 'users': {
          checkAccess(interaction, 'access_command_warn');
          const draft = getDraft(interaction.guildId, interaction.user.id);
          draft.users = new Set(interaction.values);
          await interaction.update(buildWarnPanel(draft));
          break;
        }

        case 'roles': {
          checkAccess(interaction, 'access_command_warn');
          const draft = getDraft(interaction.guildId, interaction.user.id);
          draft.roles = new Set(interaction.values);
          await interaction.update(buildWarnPanel(draft));
          break;
        }

        case 'clear': {
          checkAccess(interaction, 'access_command_warn');
          const draft = getDraft(interaction.guildId, interaction.user.id);
          draft.users.clear();
          draft.roles.clear();
          await interaction.update(buildWarnPanel(draft));
          break;
        }

        case 'next': {
          checkAccess(interaction, 'access_command_warn');
          const draft = getDraft(interaction.guildId, interaction.user.id);

          if (draft.users.size === 0 && draft.roles.size === 0) {
            throw new Error('Выбери хотя бы одного пользователя или роль.');
          }

          await interaction.showModal(buildWarnModal());
          break;
        }

        case 'submit':
          checkAccess(interaction, 'access_command_warn');
          await handleSubmit(interaction);
          break;

        case 'pick': {
          checkAccess(interaction, 'access_command_unwarn');
          const selectedIds = interaction.values.map(Number);
          selections.set(keyOf(interaction.guildId, interaction.user.id), selectedIds);
          await openManage(interaction, argument, selectedIds, 'update');
          break;
        }

        case 'removeSelected': {
          checkAccess(interaction, 'access_command_unwarn');
          const selectedIds = selections.get(keyOf(interaction.guildId, interaction.user.id)) ?? [];

          if (selectedIds.length === 0) {
            throw new Error('Сначала выбери варны в меню.');
          }

          await interaction.showModal(buildRemoveReasonModal(selectedIds.length));
          break;
        }

        case 'removeAll': {
          checkAccess(interaction, 'access_command_unwarn');
          const userId = argument;
          const warns = warnRepository.activeByUser(interaction.guildId, userId ?? '');
          const allIds = warns.map((warn) => warn.id);

          if (allIds.length === 0) {
            throw new Error('Активных варнов нет.');
          }

          selections.set(keyOf(interaction.guildId, interaction.user.id), allIds);
          await interaction.showModal(buildRemoveReasonModal(allIds.length));
          break;
        }

        case 'handle': {
          checkAccess(interaction, 'access_warn_handle');
          const alertId = Number(argument);
          const alert = warnRepository.getAlert(alertId);

          if (!alert || alert.guild_id !== interaction.guildId) {
            throw new Error('Уведомление не найдено.');
          }

          if (alert.handled_by) {
            throw new Error(`Уже обработал <@${alert.handled_by}>.`);
          }

          const source = interaction.message?.embeds?.[0];

          if (!source) {
            throw new Error('Не удалось прочитать уведомление.');
          }

          warnRepository.markAlertHandled(alertId, interaction.user.id);

          const embed = EmbedBuilder.from(source).addFields({
            name: '✅ Обработал',
            value: `<@${interaction.user.id}>`,
          });

          await interaction.update({ embeds: [embed], components: [] });
          break;
        }

        case 'period': {
          checkAccess(interaction, 'access_command_warns');
          const userId = argument;
          const scope = interaction.values[0];
          const allWarns = warnRepository.allByUser(interaction.guildId, userId ?? '');
          const { count } = warnRepository.counts(interaction.guildId, userId ?? '');
          const avatarUrl = await memberAvatar(interaction, userId);

          await interaction.update(
            buildWarnsView({ userId, allWarns, count, scope, page: 0, avatarUrl }),
          );
          break;
        }

        case 'page': {
          checkAccess(interaction, 'access_command_warns');
          const [, , scope, rawPage, userId] = interaction.customId.split(':');
          const allWarns = warnRepository.allByUser(interaction.guildId, userId ?? '');
          const { count } = warnRepository.counts(interaction.guildId, userId ?? '');
          const page = Number.parseInt(rawPage, 10) || 0;
          const avatarUrl = await memberAvatar(interaction, userId);

          await interaction.update(
            buildWarnsView({ userId, allWarns, count, scope, page, avatarUrl }),
          );
          break;
        }

        case 'removeSubmit': {
          checkAccess(interaction, 'access_command_unwarn');
          const key = keyOf(interaction.guildId, interaction.user.id);
          const warnIds = selections.get(key) ?? [];
          const reason = interaction.fields.getTextInputValue('reason').trim();

          if (warnIds.length === 0) {
            throw new Error('Варны для снятия не выбраны. Открой список заново.');
          }

          if (reason.length < 3) {
            throw new Error('Причина слишком короткая.');
          }

          const first = warnRepository.get(warnIds[0]);
          const userId = first?.user_id ?? null;

          await interaction.deferUpdate();

          await removeWarns(client, interaction.guildId, {
            warnIds,
            removedBy: interaction.user.id,
            reason,
          });

          selections.delete(key);

          if (userId) {
            await openManage(interaction, userId, [], 'edit');
          } else {
            await interaction.editReply({ content: '✅ Варны сняты.', embeds: [], components: [] });
          }
          break;
        }

        default:
          break;
      }
    } catch (error) {
      await respondError(interaction, error);
    }
  },
};
