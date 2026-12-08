import { logger } from '../core/logger.js';
import { importFile, loadFiles } from '../core/loader.js';

/**
 * Loads every command module into client.commands.
 * Command module shape: { data: SlashCommandBuilder, execute, executeMessage? }
 */
export async function loadCommands(client, directory) {
  const files = await loadFiles(directory);
  let loaded = 0;

  for (const file of files) {
    const command = await importFile(file);

    if (!command?.data?.name || typeof command.execute !== 'function') {
      logger.warn(`Skipped invalid command module: ${file}`);
      continue;
    }

    client.commands.set(command.data.name, command);
    loaded += 1;
    logger.debug(`Loaded command: /${command.data.name}`);
  }

  return loaded;
}
