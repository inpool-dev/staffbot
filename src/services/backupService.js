import { copyFileSync, existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { logger } from '../core/logger.js';

const dataDirectory = fileURLToPath(new URL('../../data/', import.meta.url));
const backupDirectory = join(dataDirectory, 'backups');
mkdirSync(backupDirectory, { recursive: true });

const SOURCE_DB = join(dataDirectory, 'bot.sqlite');
let intervalId = null;

export function startDatabaseBackup(intervalHours = 12) {
  if (intervalId) {
    clearInterval(intervalId);
  }

  const intervalMs = intervalHours * 60 * 60 * 1000;

  intervalId = setInterval(() => {
    try {
      if (!existsSync(SOURCE_DB)) {
        return;
      }

      const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
      const backupPath = join(backupDirectory, `bot-${timestamp}.sqlite`);
      copyFileSync(SOURCE_DB, backupPath);
      logger.info(`Database backup created: ${backupPath}`);
    } catch (error) {
      logger.error('Database backup failed', error);
    }
  }, intervalMs);

  // Run first backup immediately
  try {
    if (existsSync(SOURCE_DB)) {
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
      const backupPath = join(backupDirectory, `bot-${timestamp}.sqlite`);
      copyFileSync(SOURCE_DB, backupPath);
      logger.info(`Initial database backup created: ${backupPath}`);
    }
  } catch (error) {
    logger.error('Initial database backup failed', error);
  }

  logger.info(`Database backup scheduled every ${intervalHours} hour(s).`);
}

export function stopDatabaseBackup() {
  if (intervalId) {
    clearInterval(intervalId);
    intervalId = null;
  }
}
