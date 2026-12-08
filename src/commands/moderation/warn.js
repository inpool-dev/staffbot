import { MessageFlags, SlashCommandBuilder } from 'discord.js';
import { hasAccess } from '../../core/access.js';
import { buildWarnPanel } from '../../ui/warnView.js';

export default {
  data: new SlashCommandBuilder()
    .setName('warn')
    .setDescription('Выдать варн участникам или целой роли'),

  async execute(client, interaction) {
    if (!hasAccess(interaction.guildId, interaction.member, 'access_command_warn')) {
      await interaction.reply({ content: '❌ У тебя нет доступа к этой команде.', flags: MessageFlags.Ephemeral });
      return;
    }

    await interaction.reply({
      ...buildWarnPanel({ users: new Set(), roles: new Set() }),
      flags: MessageFlags.Ephemeral,
    });
  },
};
