import { fileURLToPath } from 'node:url';
import { config } from './config/config.js';
import { logger } from './core/logger.js';
import { createClient } from './core/client.js';
import { loadEvents } from './handlers/eventHandler.js';
import { loadCommands } from './handlers/commandHandler.js';
import { loadInteractions } from './handlers/interactionHandler.js';
import { registerCommands } from './services/commandService.js';
import { startDatabaseBackup } from './services/backupService.js';

const eventsDirectory = fileURLToPath(new URL('./events', import.meta.url));
const commandsDirectory = fileURLToPath(new URL('./commands', import.meta.url));
const interactionsDirectory = fileURLToPath(new URL('./interactions', import.meta.url));

async function main() {
  if (!config.token) {
    logger.error('DISCORD_TOKEN is missing. Copy .env.example to .env and fill it in.');
    process.exit(1);
  }

  if (config.autoRegisterCommands && !config.clientId) {
    logger.error('AUTO_REGISTER_COMMANDS is on, but DISCORD_CLIENT_ID is missing.');
    process.exit(1);
  }

  const client = createClient();

  const events = await loadEvents(client, eventsDirectory);
  const commands = await loadCommands(client, commandsDirectory);
  const interactions = await loadInteractions(client, interactionsDirectory);
  logger.info(`Loaded ${events} event(s), ${commands} command(s), ${interactions} interaction handler(s)`);

  if (config.autoRegisterCommands) {
    const registered = await registerCommands(client);
    logger.info(`Registered ${registered} slash command(s)`);
  }

  await client.login(config.token);

  startDatabaseBackup(12);
}

process.on('unhandledRejection', (error) => {
  logger.error('Unhandled rejection', error);
});

process.on('uncaughtException', (error) => {
  logger.error('Uncaught exception', error);
});

main().catch((error) => {
  logger.error('Fatal startup error', error);
  process.exit(1);
});
