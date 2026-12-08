import { MessageFlags, PermissionFlagsBits } from 'discord.js';
import { SETTINGS_BY_KEY } from '../settings/schema.js';
import {
  formatSettingValue,
  getGuildSettings,
  resetGuildSettings,
  ROLE_ID_KEYS,
  setGuildSetting,
} from '../settings/settingsService.js';
import {
  buildCategoriesView,
  buildChannelView,
  buildClosedView,
  buildGroupView,
  buildResetConfirmView,
  buildRoleSettingView,
  buildSingleRoleView,
  buildTextModal,
} from '../ui/settingsPanel.js';
import { publishWelcomeFromSettings } from '../services/welcomeSettings.js';
import { publishRulesFromSettings } from '../services/rulesSettings.js';
import { publishReviewsPanel } from '../services/reviewsService.js';

async function respondError(interaction, error) {
  const payload = {
    content: `❌ ${error.message ?? 'Не удалось выполнить действие.'}`,
    flags: MessageFlags.Ephemeral,
  };

  if (interaction.replied || interaction.deferred) {
    await interaction.followUp(payload).catch(() => {});
  } else {
    await interaction.reply(payload).catch(() => {});
  }
}

async function selectSetting(interaction, guildId, groupId) {
  const key = interaction.values[0];
  const field = SETTINGS_BY_KEY.get(key);

  if (!field) {
    throw new Error('Неизвестная настройка.');
  }

  const settings = getGuildSettings(guildId);

  if (field.type === 'channel') {
    await interaction.update(buildChannelView(guildId, key));
    return;
  }

  if (ROLE_ID_KEYS.has(field.key)) {
    await interaction.update(buildRoleSettingView(guildId, key));
    return;
  }

  if (field.type === 'role') {
    await interaction.update(buildSingleRoleView(guildId, key));
    return;
  }

  if (field.type === 'text') {
    await interaction.showModal(buildTextModal(field, settings[key]));
    return;
  }

  if (field.type === 'boolean') {
    const next = settings[key] === 'true' ? 'false' : 'true';
    setGuildSetting(guildId, key, next);
    await interaction.update(buildGroupView(guildId, field.group ?? groupId));
  }
}

async function submitModal(interaction, guildId, key) {
  const field = SETTINGS_BY_KEY.get(key);

  if (!field) {
    throw new Error('Неизвестная настройка.');
  }

  const value = interaction.fields.getTextInputValue('value');
  setGuildSetting(guildId, key, value);

  await interaction.update(buildGroupView(guildId, field.group));
}

async function publishWelcome(interaction, client, guildId) {
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });
  const { message, mode } = await publishWelcomeFromSettings(client, guildId);

  await interaction.editReply({
    content: `✅ Welcome ${mode === 'edited' ? 'обновлён' : 'опубликован'}: ${message.url}`,
  });
}

async function publishRules(interaction, client, guildId) {
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });
  const { urls, count } = await publishRulesFromSettings(client, guildId);

  await interaction.editReply({
    content: `✅ Правила опубликованы: ${count} сообщени${count === 1 ? 'е' : 'й'}\n${urls[0] ?? ''}`,
  });
}

async function publishReviews(interaction, client, guildId) {
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });
  const { message } = await publishReviewsPanel(client, guildId);

  await interaction.editReply({
    content: `✅ Панель отзывов опубликована: ${message.url}`,
  });
}

export default {
  prefix: 'settings',

  async execute(client, interaction) {
    if (!interaction.inGuild()) {
      return respondError(interaction, new Error('Команда работает только на сервере.'));
    }

    if (!interaction.memberPermissions?.has(PermissionFlagsBits.ManageGuild)) {
      return respondError(interaction, new Error('Нужно право «Управлять сервером».'));
    }

    const guildId = interaction.guildId;
    const [, action, argument] = interaction.customId.split(':');

    try {
      switch (action) {
        case 'category':
          await interaction.update(buildGroupView(guildId, interaction.values[0]));
          break;

        case 'group':
          await interaction.update(buildGroupView(guildId, argument));
          break;

        case 'select':
          await selectSetting(interaction, guildId, argument);
          break;

        case 'channel': {
          const field = SETTINGS_BY_KEY.get(argument);
          setGuildSetting(guildId, argument, interaction.values[0]);
          await interaction.update(buildGroupView(guildId, field?.group ?? 'channels'));
          break;
        }

        case 'role': {
          const field = SETTINGS_BY_KEY.get(argument);
          const roleIds = interaction.values.join(',');
          setGuildSetting(guildId, argument, roleIds);

          if (field?.type === 'role') {
            await interaction.update(buildSingleRoleView(guildId, argument));
          } else {
            await interaction.update(buildRoleSettingView(guildId, argument));
          }
          break;
        }

        case 'modal':
          await submitModal(interaction, guildId, argument);
          break;

        case 'back':
          await interaction.update(buildCategoriesView(guildId));
          break;

        case 'publish':
          await publishWelcome(interaction, client, guildId);
          break;

        case 'rulesPublish':
          await publishRules(interaction, client, guildId);
          break;

        case 'reviewsPublish':
          await publishReviews(interaction, client, guildId);
          break;

        case 'reset':
          if (argument === 'confirm') {
            resetGuildSettings(guildId);
            await interaction.update(buildCategoriesView(guildId));
          } else if (argument === 'cancel') {
            await interaction.update(buildCategoriesView(guildId));
          } else {
            await interaction.update(buildResetConfirmView(guildId));
          }
          break;

        case 'close':
          await interaction.update(buildClosedView());
          break;

        default:
          break;
      }
    } catch (error) {
      await respondError(interaction, error);
    }
  },
};
