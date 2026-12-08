import { MessageFlags, PermissionFlagsBits, SlashCommandBuilder } from 'discord.js';
import { buildCategoriesView } from '../../ui/settingsPanel.js';
import { hasAccess } from '../../core/access.js';

export default {
  data: new SlashCommandBuilder()
    .setName('settings')
    .setDescription('Настройки бота')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild),

  async execute(client, interaction) {
    if (!hasAccess(interaction.guildId, interaction.member, 'access_command_settings')) {
      await interaction.reply({ content: '❌ У тебя нет доступа к этой команде.', flags: MessageFlags.Ephemeral });
      return;
    }

    await interaction.reply({
      ...buildCategoriesView(interaction.guildId),
      flags: MessageFlags.Ephemeral,
    });
  },
};
