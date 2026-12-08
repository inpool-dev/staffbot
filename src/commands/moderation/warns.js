import { MessageFlags, SlashCommandBuilder } from 'discord.js';
import { hasAccess } from '../../core/access.js';
import { warnRepository } from '../../database/warnRepository.js';
import { buildWarnsView } from '../../ui/warnView.js';

export default {
  data: new SlashCommandBuilder()
    .setName('warns')
    .setDescription('Варны участника и история')
    .addUserOption((option) =>
      option.setName('user').setDescription('Чьи варны показать').setRequired(true),
    ),

  async execute(client, interaction) {
    if (!hasAccess(interaction.guildId, interaction.member, 'access_command_warns')) {
      await interaction.reply({ content: '❌ У тебя нет доступа к этой команде.', flags: MessageFlags.Ephemeral });
      return;
    }

    const target = interaction.options.getUser('user');
    const allWarns = warnRepository.allByUser(interaction.guildId, target.id);
    const { count } = warnRepository.counts(interaction.guildId, target.id);
    const member = await interaction.guild.members.fetch(target.id).catch(() => null);
    const avatarUrl = member?.displayAvatarURL({ size: 128 }) ?? target.displayAvatarURL({ size: 128 });

    await interaction.reply({
      ...buildWarnsView({ userId: target.id, allWarns, count, scope: 'active', avatarUrl }),
      flags: MessageFlags.Ephemeral,
    });
  },
};
