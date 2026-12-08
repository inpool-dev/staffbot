import { fileURLToPath } from 'node:url';
import { config } from '../src/config/config.js';
import { logger } from '../src/core/logger.js';
import { createClient } from '../src/core/client.js';
import { loadCommands } from '../src/handlers/commandHandler.js';
import { registerCommands } from '../src/services/commandService.js';

const commandsDirectory = fileURLToPath(new URL('../src/commands', import.meta.url));

async function main() {
  if (!config.token || !config.clientId) {
    logger.error('DISCORD_TOKEN and DISCORD_CLIENT_ID must be set in .env.');
    process.exit(1);
  }

  const client = createClient();
  const loaded = await loadCommands(client, commandsDirectory);

  if (loaded === 0) {
    logger.warn('No commands found. Nothing to register.');
    return;
  }

  const registered = await registerCommands(client);
  logger.info(`Registered ${registered} slash command(s) ${config.guildId ? `in guild ${config.guildId}` : 'globally'}`);
}

main().catch((error) => {
  logger.error('Failed to register commands', error);
  process.exit(1);
});
