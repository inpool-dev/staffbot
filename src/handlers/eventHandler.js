import { logger } from '../core/logger.js';
import { importFile, loadFiles } from '../core/loader.js';

/**
 * Loads every event module and binds it to the client.
 * Event module shape: { name, once?, execute(client, ...args) }
 */
export async function loadEvents(client, directory) {
  const files = await loadFiles(directory);
  let loaded = 0;

  for (const file of files) {
    const event = await importFile(file);

    if (!event?.name || typeof event.execute !== 'function') {
      logger.warn(`Skipped invalid event module: ${file}`);
      continue;
    }

    const handler = (...args) => event.execute(client, ...args);

    if (event.once) {
      client.once(event.name, handler);
    } else {
      client.on(event.name, handler);
    }

    loaded += 1;
    logger.debug(`Loaded event: ${event.name}`);
  }

  return loaded;
}
