import { REST, Routes } from 'discord.js';
import { config } from '../config/config.js';

/**
 * Pushes all loaded slash commands to Discord.
 * Guild-scoped registration applies instantly; global can take up to an hour.
 */
export async function registerCommands(client) {
  const body = [...client.commands.values()].map((command) => command.data.toJSON());

  if (body.length === 0) {
    return 0;
  }

  const rest = new REST({ version: '10' }).setToken(config.token);
  const route = config.guildId
    ? Routes.applicationGuildCommands(config.clientId, config.guildId)
    : Routes.applicationCommands(config.clientId);

  await rest.put(route, { body });
  return body.length;
}
