import { rulesPage as baseRules } from '../config/rules.js';
import { getGuildSettings, setGuildSetting } from '../settings/settingsService.js';
import { publishRules } from './rulesService.js';

const BANNER_KEYS = ['general', 'text', 'voice', 'extra'];

function parseColor(value) {
  if (!value) {
    return null;
  }

  const hex = value.replace(/^#|^0x/i, '');

  if (!/^[0-9a-f]{6}$/i.test(hex)) {
    return null;
  }

  return Number.parseInt(hex, 16);
}

function parseIds(value) {
  return (value ?? '')
    .split(',')
    .map((id) => id.trim())
    .filter(Boolean);
}

/**
 * Merges database settings into the base rules config.
 * Empty banner setting keeps the config banner, `none` removes it.
 */
export function rulesFromSettings(settings) {
  const page = structuredClone(baseRules);

  page.channelId = settings.rules_channel_id || page.channelId;
  page.cardColor = parseColor(settings.rules_card_color) ?? page.cardColor;
  page.emojis = {
    ...page.emojis,
    rule: settings.rules_emoji_rule || page.emojis?.rule,
    punishment: settings.rules_emoji_punishment || page.emojis?.punishment,
    term: settings.rules_emoji_term || page.emojis?.term,
  };

  page.sections = page.sections.map((section, index) => {
    const key = BANNER_KEYS[index];

    if (!key) {
      return section;
    }

    const value = settings[`rules_banner_${key}`];

    if (value === 'none') {
      return { ...section, bannerUrl: null };
    }

    return value ? { ...section, bannerUrl: value } : section;
  });

  return page;
}

/**
 * Publishes the rules page from the guild settings, deletes the previously
 * published messages and stores the new message IDs for the next run.
 */
export async function publishRulesFromSettings(client, guildId) {
  const settings = getGuildSettings(guildId);

  if (!settings.rules_channel_id) {
    throw new Error('Сначала выбери «Канал правил» в настройках.');
  }

  const page = rulesFromSettings(settings);
  page.cleanupMessageIds = parseIds(settings.rules_message_ids);

  const urls = await publishRules(client, page);
  const ids = urls.map((url) => url.split('/').pop());

  setGuildSetting(guildId, 'rules_message_ids', ids.join(','));

  return { urls, count: ids.length };
}
