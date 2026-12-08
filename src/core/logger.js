import { appendFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { config } from '../config/config.js';

const LEVELS = {
  error: 0,
  warn: 1,
  info: 2,
  debug: 3,
};

const threshold = LEVELS[config.logLevel] ?? LEVELS.info;

const logDirectory = fileURLToPath(new URL('../../logs/', import.meta.url));
mkdirSync(logDirectory, { recursive: true });
const logFile = join(logDirectory, 'bot.log');

function serializeMeta(meta) {
  if (meta === undefined) {
    return '';
  }

  if (meta instanceof Error) {
    return `\n${meta.stack ?? meta.message}`;
  }

  try {
    return ` ${JSON.stringify(meta)}`;
  } catch {
    return ` ${String(meta)}`;
  }
}

function write(level, message, meta) {
  if (LEVELS[level] > threshold) {
    return;
  }

  const line = `[${new Date().toISOString()}] [${level.toUpperCase()}] ${message}${serializeMeta(meta)}`;
  const sink = level === 'error' ? console.error : level === 'warn' ? console.warn : console.log;

  sink(line);

  try {
    appendFileSync(logFile, `${line}\n`);
  } catch {
    // Logging must never break the bot.
  }
}

export const logger = {
  error: (message, meta) => write('error', message, meta),
  warn: (message, meta) => write('warn', message, meta),
  info: (message, meta) => write('info', message, meta),
  debug: (message, meta) => write('debug', message, meta),
};
