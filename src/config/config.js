import 'dotenv/config';
import { DEFAULT_PREFIX, DEFAULT_LOG_LEVEL } from '../utils/constants.js';

function asBoolean(value) {
  return String(value ?? '').toLowerCase() === 'true';
}

function asIdList(value, fallback) {
  return String(value ?? fallback)
    .split(',')
    .map((id) => id.trim())
    .filter(Boolean);
}

const settingsUserIds = asIdList(
  process.env.SETTINGS_USER_IDS,
  '1138104904045576202,1205243667728572446',
);

export const config = Object.freeze({
  token: process.env.DISCORD_TOKEN ?? '',
  clientId: process.env.DISCORD_CLIENT_ID ?? '',
  guildId: process.env.DISCORD_GUILD_ID ?? '',
  prefix: process.env.COMMAND_PREFIX ?? DEFAULT_PREFIX,
  autoRegisterCommands: asBoolean(process.env.AUTO_REGISTER_COMMANDS),
  logLevel: (process.env.LOG_LEVEL ?? DEFAULT_LOG_LEVEL).toLowerCase(),
  settingsUserIds: Object.freeze(settingsUserIds),
});
