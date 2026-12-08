import 'dotenv/config';
import { DEFAULT_PREFIX, DEFAULT_LOG_LEVEL } from '../utils/constants.js';

function asBoolean(value) {
  return String(value ?? '').toLowerCase() === 'true';
}

export const config = Object.freeze({
  token: process.env.DISCORD_TOKEN ?? '',
  clientId: process.env.DISCORD_CLIENT_ID ?? '',
  guildId: process.env.DISCORD_GUILD_ID ?? '',
  prefix: process.env.COMMAND_PREFIX ?? DEFAULT_PREFIX,
  autoRegisterCommands: asBoolean(process.env.AUTO_REGISTER_COMMANDS),
  logLevel: (process.env.LOG_LEVEL ?? DEFAULT_LOG_LEVEL).toLowerCase(),
});
