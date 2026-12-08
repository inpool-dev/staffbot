import { config } from '../config/config.js';
import { getGuildSettings } from '../settings/settingsService.js';
import { logger } from '../core/logger.js';
import { parseCommandInput, stripPrefix } from '../utils/helpers.js';

class MessageService {
  async handle(client, message) {
    if (message.author.bot) {
      return;
    }

    const content = message.content.trim();
    if (!content) {
      return;
    }

    const settings = message.guildId ? getGuildSettings(message.guildId) : null;
    const prefix = settings?.command_prefix || config.prefix;

    if (await this.handlePrefixedCommand(client, message, content, prefix)) {
      return;
    }
  }

  async handlePrefixedCommand(client, message, content, prefix) {
    const body = stripPrefix(content, prefix);
    if (body === null) {
      return false;
    }

    const { name } = parseCommandInput(body);
    const command = client.commands.get(name);

    if (!command?.executeMessage) {
      return false;
    }

    try {
      await command.executeMessage(client, message);
    } catch (error) {
      logger.error(`Message command "${name}" failed`, error);
      await message.reply('Command failed.').catch(() => {});
    }

    return true;
  }
}

export const messageService = new MessageService();
