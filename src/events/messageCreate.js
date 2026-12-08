import { Events } from 'discord.js';
import { logger } from '../core/logger.js';
import { messageService } from '../services/messageService.js';

export default {
  name: Events.MessageCreate,
  async execute(client, message) {
    try {
      await messageService.handle(client, message);
    } catch (error) {
      logger.error('Failed to handle message', error);
    }
  },
};
