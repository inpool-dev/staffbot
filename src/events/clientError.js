import { Events } from 'discord.js';
import { logger } from '../core/logger.js';

export default {
  name: Events.Error,
  execute(client, error) {
    logger.error('Discord client error', error);
  },
};
