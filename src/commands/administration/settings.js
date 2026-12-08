import { MessageFlags, SlashCommandBuilder } from 'discord.js';
import { buildCategoriesView } from '../../ui/settingsPanel.js';
import { canUseSettings } from '../../core/access.js';

export default {
  data: new SlashCommandBuilder().setName('settings').setDescription('Настройки бота'),

  async execute(client, interaction) {
    if (!canUseSettings(interaction.user.id)) {
      await interaction.reply({ content: '❌ У тебя нет доступа к этой команде.', flags: MessageFlags.Ephemeral });
      return;
    }

    await interaction.reply({
      ...buildCategoriesView(interaction.guildId),
      flags: MessageFlags.Ephemeral,
    });
  },
};
