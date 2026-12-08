import { welcome as baseWelcome } from '../config/welcome.js';
import { getGuildSettings, setGuildSetting } from '../settings/settingsService.js';
import { deliverWelcome } from './welcomeService.js';

const CHANNEL_SETTING_KEYS = [
  'rules_channel_id',
  'content_channel_id',
  'apply_channel_id',
  'complaints_channel_id',
  'help_channel_id',
  'updates_channel_id',
  'devblog_channel_id',
];

function resolveImage(value) {
  if (value === 'none') return false;
  if (!value || value === 'random') return null;
  return value;
}

/**
 * Merges database settings into the base welcome config.
 */
export function welcomeFromSettings(settings) {
  const config = structuredClone(baseWelcome);

  config.serverName = settings.server_name || baseWelcome.serverName;
  config.game = settings.game_name || baseWelcome.game;
  config.mode = settings.game_mode || baseWelcome.game_mode;
  config.founded = settings.founded_at || baseWelcome.founded;
  config.gameIp = settings.game_ip || baseWelcome.gameIp;
  config.playUrl = settings.play_url || baseWelcome.playUrl;
  config.heroImage = resolveImage(settings.hero_image);

  config.delivery.channelId = settings.welcome_channel_id || baseWelcome.delivery.channelId;
  config.delivery.messageId = settings.welcome_message_id || null;

  config.links = Object.fromEntries(
    CHANNEL_SETTING_KEYS.map((key) => [key, settings[key] || null]),
  );

  return config;
}

/**
 * Publishes (or edits) the welcome message using the current guild settings,
 * then stores the resulting channel and message IDs.
 */
export async function publishWelcomeFromSettings(client, guildId) {
  const settings = getGuildSettings(guildId);

  if (!settings.welcome_channel_id) {
    throw new Error('Сначала выбери «Канал welcome» в настройках.');
  }

  const config = welcomeFromSettings(settings);
  const { message, mode } = await deliverWelcome(client, config);

  setGuildSetting(guildId, 'welcome_channel_id', message.channelId);
  setGuildSetting(guildId, 'welcome_message_id', message.id);

  return { message, mode };
}
