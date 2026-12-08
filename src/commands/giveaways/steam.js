import { MessageFlags, SlashCommandBuilder } from 'discord.js';
import { steamRepository } from '../../database/steamRepository.js';
import { GIVEAWAY_IDS, buildSteamModal, buildSteamView } from '../../ui/giveawayView.js';
import { hasAccess } from '../../core/access.js';

export default {
  data: new SlashCommandBuilder()
    .setName('steam')
    .setDescription('Привязка SteamID')
    .addSubcommand((subcommand) =>
      subcommand.setName('link').setDescription('Привязать SteamID'),
    )
    .addSubcommand((subcommand) =>
      subcommand.setName('view').setDescription('Посмотреть привязанный SteamID'),
    )
    .addSubcommand((subcommand) =>
      subcommand.setName('unlink').setDescription('Отвязать SteamID'),
    ),

  async execute(client, interaction) {
    if (!hasAccess(interaction.guildId, interaction.member, 'access_command_steam')) {
      await interaction.reply({ content: '❌ У тебя нет доступа к этой команде.', flags: MessageFlags.Ephemeral });
      return;
    }

    const subcommand = interaction.options.getSubcommand();

    if (subcommand === 'link') {
      await interaction.showModal(
        buildSteamModal(GIVEAWAY_IDS.steamProfile, 'Привязка SteamID'),
      );
      return;
    }

    if (subcommand === 'view') {
      const account = steamRepository.get(interaction.guildId, interaction.user.id);

      if (!account) {
        await interaction.reply({
          content: 'SteamID не привязан. Используй `/steam link`.',
          flags: MessageFlags.Ephemeral,
        });
        return;
      }

      await interaction.reply({
        ...buildSteamView(account),
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    if (subcommand === 'unlink') {
      steamRepository.remove(interaction.guildId, interaction.user.id);
      await interaction.reply({
        content: 'SteamID отвязан.',
        flags: MessageFlags.Ephemeral,
      });
    }
  },
};
