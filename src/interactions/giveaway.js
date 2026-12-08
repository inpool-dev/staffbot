import { MessageFlags, PermissionFlagsBits } from 'discord.js';
import { giveawayRepository as repo } from '../database/giveawayRepository.js';
import { steamRepository } from '../database/steamRepository.js';
import { parseSteamId } from '../utils/steam.js';
import { GIVEAWAY_IDS, buildDraftModal, buildDraftPanel, buildSteamModal } from '../ui/giveawayView.js';
import {
  getDraft,
  removeDraft,
  resetDraft,
  updateDraft,
} from '../giveaways/draftStore.js';
import {
  createGiveaway,
  joinGiveaway,
  refreshGiveawayMessage,
  rerollGiveaway,
} from '../giveaways/giveawayService.js';
import { hasAccess } from '../core/access.js';

const ephemeral = (payload) => ({ ...payload, flags: MessageFlags.Ephemeral });

const DRAFT_FIELDS = {
  draftTitle: 'title',
  draftDescription: 'description',
  draftPrizes: 'prizes',
  draftDuration: 'duration',
};

const MODAL_FIELDS = {
  titleModal: 'title',
  descriptionModal: 'description',
  prizesModal: 'prizes',
  durationModal: 'duration',
};

function requireAdmin(interaction) {
  if (!interaction.memberPermissions?.has(PermissionFlagsBits.ManageGuild)) {
    throw new Error('Нужно право «Управлять сервером».');
  }
}

async function respondError(interaction, error) {
  const payload = { content: `❌ ${error.message ?? 'Ошибка.'}`, flags: MessageFlags.Ephemeral };

  if (interaction.replied || interaction.deferred) {
    await interaction.followUp(payload).catch(() => {});
  } else {
    await interaction.reply(payload).catch(() => {});
  }
}

function requireGiveaway(id) {
  const giveaway = repo.get(Number(id));
  if (!giveaway) {
    throw new Error('Розыгрыш не найден.');
  }
  return giveaway;
}

async function saveSteam(interaction) {
  const raw = interaction.fields.getTextInputValue('steam');
  const steamId = parseSteamId(raw);

  if (!steamId) {
    throw new Error('Неверный SteamID. Подойдёт SteamID64, STEAM_0:1:..., [U:1:...] или ссылка на профиль.');
  }

  steamRepository.set(interaction.guildId, interaction.user.id, steamId);
  return steamId;
}

async function editDraftFromModal(interaction, field) {
  requireAdmin(interaction);

  const draft = getDraft(interaction.guildId, interaction.user.id, interaction.channelId);
  const value = interaction.fields.getTextInputValue('value');

  if (field === 'prizes') {
    const prizes = value
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);

    if (prizes.length > 20) {
      throw new Error('Максимум 20 призов — столько же победителей.');
    }

    draft.prizes = prizes;
  } else if (field === 'duration') {
    const minutes = Number.parseInt(value, 10);

    if (!Number.isInteger(minutes) || minutes < 1 || minutes > 10080) {
      throw new Error('Длительность должна быть от 1 минуты до 7 дней.');
    }

    draft.durationMinutes = minutes;
  } else if (field === 'description') {
    draft.description = value.trim();
  } else {
    draft.title = value.trim();
  }

  await interaction.update(buildDraftPanel(draft));
}

async function publishDraft(interaction, client) {
  requireAdmin(interaction);

  const draft = getDraft(interaction.guildId, interaction.user.id, interaction.channelId);

  if (!draft.title) {
    throw new Error('Добавь название розыгрыша.');
  }
  if (draft.prizes.length === 0) {
    throw new Error('Добавь хотя бы один приз.');
  }
  if (!draft.channelId) {
    throw new Error('Выбери канал публикации.');
  }

  await interaction.deferReply({ flags: MessageFlags.Ephemeral });

  const { message } = await createGiveaway(client, {
    guildId: interaction.guildId,
    channelId: draft.channelId,
    hostId: interaction.user.id,
    title: draft.title,
    description: draft.description,
    durationMinutes: draft.durationMinutes,
    prizeNames: draft.prizes,
  });

  removeDraft(interaction.guildId, interaction.user.id);
  await interaction.editReply(`✅ Розыгрыш опубликован: ${message.url}`);
}

async function handleJoin(interaction, giveawayId) {
  const giveaway = requireGiveaway(giveawayId);
  const account = steamRepository.get(interaction.guildId, interaction.user.id);

  if (!account) {
    await interaction.showModal(
      buildSteamModal(GIVEAWAY_IDS.steamModal(giveaway.id), 'SteamID для участия'),
    );
    return;
  }

  const { added } = joinGiveaway(giveaway.id, interaction.user.id, account.steam_id);
  await refreshGiveawayMessage(interaction.client, giveaway.id);

  await interaction.reply(
    ephemeral({
      content: added
        ? `✅ Ты участвуешь в розыгрыше **«${giveaway.title}»**. Удачи!`
        : 'Ты уже участвуешь в этом розыгрыше.',
    }),
  );
}

async function handleSteamModal(interaction, giveawayId) {
  const steamId = await saveSteam(interaction);

  if (giveawayId === 'none') {
    await interaction.reply(ephemeral({ content: `✅ SteamID \`${steamId}\` привязан.` }));
    return;
  }

  const giveaway = requireGiveaway(giveawayId);
  const { added } = joinGiveaway(giveaway.id, interaction.user.id, steamId);
  await refreshGiveawayMessage(interaction.client, giveaway.id);

  await interaction.reply(
    ephemeral({
      content: added
        ? `✅ SteamID \`${steamId}\` привязан. Ты участвуешь в розыгрыше **«${giveaway.title}»**.`
        : `✅ SteamID \`${steamId}\` привязан. Ты уже участвуешь в этом розыгрыше.`,
    }),
  );
}

async function handleReroll(interaction, giveawayId) {
  requireAdmin(interaction);
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });

  const { winners } = await rerollGiveaway(interaction.client, Number(giveawayId));
  await interaction.editReply(
    `🔁 Новые победители: ${winners.map((winner) => `<@${winner.user_id}>`).join(', ')}`,
  );
}

export default {
  prefix: 'giveaway',

  async execute(client, interaction) {
    if (!interaction.inGuild()) {
      return respondError(interaction, new Error('Работает только на сервере.'));
    }

    const [, action, argument] = interaction.customId.split(':');

    try {
      if (DRAFT_FIELDS[action]) {
        requireAdmin(interaction);
        const draft = getDraft(interaction.guildId, interaction.user.id, interaction.channelId);
        await interaction.showModal(buildDraftModal(DRAFT_FIELDS[action], draft));
        return;
      }

      if (MODAL_FIELDS[action]) {
        await editDraftFromModal(interaction, MODAL_FIELDS[action]);
        return;
      }

      switch (action) {
        case 'draftChannel': {
          requireAdmin(interaction);
          const draft = updateDraft(interaction.guildId, interaction.user.id, interaction.channelId, {
            channelId: interaction.values[0],
          });
          await interaction.update(buildDraftPanel(draft));
          break;
        }

        case 'draftReset': {
          requireAdmin(interaction);
          const draft = resetDraft(interaction.guildId, interaction.user.id, interaction.channelId);
          await interaction.update(buildDraftPanel(draft));
          break;
        }

        case 'publish':
          await publishDraft(interaction, client);
          break;

        case 'join':
          if (!hasAccess(interaction.guildId, interaction.member, 'access_giveaway_join')) {
            throw new Error('У тебя нет доступа к участию в розыгрышах.');
          }
          await handleJoin(interaction, argument);
          break;

        case 'steamModal':
          await handleSteamModal(interaction, argument);
          break;

        case 'steamProfile':
          await saveSteam(interaction);
          await interaction.reply(ephemeral({ content: '✅ SteamID привязан.' }));
          break;

        case 'reroll':
          await handleReroll(interaction, argument);
          break;

        default:
          break;
      }
    } catch (error) {
      await respondError(interaction, error);
    }
  },
};
