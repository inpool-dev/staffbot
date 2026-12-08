import { MessageFlags, PermissionFlagsBits, SlashCommandBuilder } from 'discord.js';
import { publishReviewsPanel } from '../../services/reviewsService.js';
import { hasAccess } from '../../core/access.js';

export default {
  data: new SlashCommandBuilder()
    .setName('review')
    .setDescription('Опубликовать панель отзывов')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild),

  async execute(client, interaction) {
    if (!hasAccess(interaction.guildId, interaction.member, 'access_command_review')) {
      await interaction.reply({ content: '❌ У тебя нет доступа к этой команде.', flags: MessageFlags.Ephemeral });
      return;
    }

    await interaction.deferReply({ flags: MessageFlags.Ephemeral });

    const { message } = await publishReviewsPanel(client, interaction.guildId);

    await interaction.editReply({ content: `✅ Панель отзывов опубликована: ${message.url}` });
  },
};