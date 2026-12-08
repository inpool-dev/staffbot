import { Events } from 'discord.js';
import { logger } from '../core/logger.js';
import { resumeActiveGiveaways } from '../giveaways/giveawayService.js';

export default {
  name: Events.ClientReady,
  once: true,
  async execute(client) {
    logger.info(`Logged in as ${client.user.tag} (${client.guilds.cache.size} guilds)`);

    const resumed = await resumeActiveGiveaways(client);
    if (resumed > 0) {
      logger.info(`Resumed ${resumed} active giveaway(s)`);
    }
  },
};
