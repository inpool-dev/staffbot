import { logger } from '../core/logger.js';
import { importFile, loadFiles } from '../core/loader.js';

/**
 * Loads interaction handlers into client.interactions keyed by customId prefix.
 * Handler module shape: { prefix, execute(client, interaction) }
 */
export async function loadInteractions(client, directory) {
  const files = await loadFiles(directory);
  let loaded = 0;

  for (const file of files) {
    const handler = await importFile(file);

    if (!handler?.prefix || typeof handler.execute !== 'function') {
      logger.warn(`Skipped invalid interaction module: ${file}`);
      continue;
    }

    client.interactions.set(handler.prefix, handler);
    loaded += 1;
    logger.debug(`Loaded interaction handler: ${handler.prefix}`);
  }

  return loaded;
}
