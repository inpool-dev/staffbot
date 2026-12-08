import { Events } from 'discord.js';
import { logger } from '../core/logger.js';

export default {
  name: Events.InteractionCreate,
  async execute(client, interaction) {
    if (interaction.isChatInputCommand()) {
      const command = client.commands.get(interaction.commandName);

      if (!command) {
        return;
      }

      try {
        await command.execute(client, interaction);
      } catch (error) {
        logger.error(`Command "/${interaction.commandName}" failed`, error);

        const payload = { content: 'Command failed.', ephemeral: true };

        if (interaction.replied || interaction.deferred) {
          await interaction.followUp(payload).catch(() => {});
        } else {
          await interaction.reply(payload).catch(() => {});
        }
      }

      return;
    }

    if (!interaction.isMessageComponent() && !interaction.isModalSubmit()) {
      return;
    }

    const [namespace] = interaction.customId.split(':');
    const handler = client.interactions?.get(namespace);

    if (!handler) {
      return;
    }

    try {
      await handler.execute(client, interaction);
    } catch (error) {
      logger.error(`Interaction "${interaction.customId}" failed`, error);
    }
  },
};
