import { MessageFlags, SlashCommandBuilder } from 'discord.js';
import { hasAccess } from '../../core/access.js';
import { warnRepository } from '../../database/warnRepository.js';
import { buildWarnManageView } from '../../ui/warnView.js';

export default {
  data: new SlashCommandBuilder()
    .setName('unwarn')
    .setDescription('Снять активный варн с участника')
    .addUserOption((option) =>
      option.setName('user').setDescription('С кого снять варн').setRequired(true),
    ),

  async execute(client, interaction) {
    if (!hasAccess(interaction.guildId, interaction.member, 'access_command_unwarn')) {
      await interaction.reply({ content: '❌ У тебя нет доступа к этой команде.', flags: MessageFlags.Ephemeral });
      return;
    }

    const target = interaction.options.getUser('user');
    const warns = warnRepository.activeByUser(interaction.guildId, target.id);
    const counts = warnRepository.counts(interaction.guildId, target.id);

    await interaction.reply({
      ...buildWarnManageView({ userId: target.id, warns, ...counts }),
      flags: MessageFlags.Ephemeral,
    });
  },
};
