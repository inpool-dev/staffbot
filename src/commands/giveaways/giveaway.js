import { MessageFlags, PermissionFlagsBits, SlashCommandBuilder } from 'discord.js';
import { getDraft } from '../../giveaways/draftStore.js';
import { buildDraftPanel } from '../../ui/giveawayView.js';
import { hasAccess } from '../../core/access.js';

export default {
  data: new SlashCommandBuilder()
    .setName('giveaway')
    .setDescription('Настройка и создание розыгрыша')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild),

  async execute(client, interaction) {
    if (!hasAccess(interaction.guildId, interaction.member, 'access_command_giveaway')) {
      await interaction.reply({ content: '❌ У тебя нет доступа к этой команде.', flags: MessageFlags.Ephemeral });
      return;
    }

    const draft = getDraft(interaction.guildId, interaction.user.id, interaction.channelId);

    await interaction.reply({
      ...buildDraftPanel(draft),
      flags: MessageFlags.Ephemeral,
    });
  },
};
