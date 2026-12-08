import { settingsRepository } from '../database/settingsRepository.js';
import { SETTINGS, SETTINGS_BY_KEY } from './schema.js';

const SNOWFLAKE_PATTERN = /^\d{17,20}$/;
const HEX_COLOR_PATTERN = /^[0-9a-f]{6}$/i;
const BANNER_KEYS = new Set([
  'rules_banner_general',
  'rules_banner_text',
  'rules_banner_voice',
  'rules_banner_extra',
]);
const ROLE_ID_KEYS = new Set([
  'access_command_review',
  'access_command_settings',
  'access_command_steam',
  'access_command_giveaway',
  'access_command_warn',
  'access_command_unwarn',
  'access_command_warns',
  'access_warn_handle',
  'access_giveaway_join',
  'access_button_review_open',
  'access_button_review_report',
  'access_button_review_delete',
]);
const REVIEW_NUMBER_KEYS = new Map([
  ['reviews_comment_min', { min: 1, max: 500 }],
  ['reviews_comment_max', { min: 10, max: 1000 }],
  ['reviews_cooldown_minutes', { min: 0, max: 10080 }],
  ['voice_limit', { min: 1, max: 99 }],
]);
const COLOR_KEYS = new Set([
  'rules_card_color',
  'reviews_panel_color',
  'reviews_card_color',
  'reviews_report_color',
]);
const MESSAGE_ID_KEYS = new Set([
  'welcome_message_id',
  'reviews_panel_message_id',
]);

function isHttpUrl(value) {
  return /^https?:\/\/\S+$/i.test(value);
}

function normalize(field, rawValue) {
  const value = String(rawValue ?? '').trim();

  if (field.type === 'boolean') {
    return value === 'true' ? 'true' : 'false';
  }

  if (field.key === 'command_prefix' && value.length === 0) {
    throw new Error('Префикс не может быть пустым.');
  }

  if (field.maxLength && value.length > field.maxLength) {
    throw new Error(`Максимум ${field.maxLength} символов.`);
  }

  if (field.type === 'channel' && value && !SNOWFLAKE_PATTERN.test(value)) {
    throw new Error('Некорректный ID канала.');
  }

  if (field.type === 'role' && value && !SNOWFLAKE_PATTERN.test(value)) {
    throw new Error('Некорректный ID роли.');
  }

  if (MESSAGE_ID_KEYS.has(field.key) && value && !SNOWFLAKE_PATTERN.test(value)) {
    throw new Error('Некорректный ID сообщения.');
  }

  if (ROLE_ID_KEYS.has(field.key) && value) {
    const ids = value.split(',').map((id) => id.trim()).filter(Boolean);

    if (ids.some((id) => !SNOWFLAKE_PATTERN.test(id))) {
      throw new Error('ID ролей — числа через запятую.');
    }

    return ids.join(',');
  }

  if (field.key === 'play_url' && value && !isHttpUrl(value)) {
    throw new Error('Ссылка должна начинаться с http:// или https://');
  }

  if (field.key === 'hero_image' && value && !['random', 'none'].includes(value) && !isHttpUrl(value)) {
    throw new Error('Укажи random, none или URL картинки.');
  }

  if (COLOR_KEYS.has(field.key)) {
    const hex = value.replace(/^#|^0x/i, '');

    if (!HEX_COLOR_PATTERN.test(hex)) {
      throw new Error('Цвет — HEX из 6 символов, например 2b2d31.');
    }

    return hex.toLowerCase();
  }

  if (BANNER_KEYS.has(field.key) && value && value !== 'none' && !isHttpUrl(value)) {
    throw new Error('Укажи URL картинки, none или оставь пустым.');
  }

  if (field.key === 'rules_message_ids' && value) {
    const ids = value.split(',').map((id) => id.trim()).filter(Boolean);

    if (ids.some((id) => !SNOWFLAKE_PATTERN.test(id))) {
      throw new Error('ID сообщений — числа через запятую.');
    }

    return ids.join(',');
  }

  if (REVIEW_NUMBER_KEYS.has(field.key)) {
    const range = REVIEW_NUMBER_KEYS.get(field.key);
    const number = Number.parseInt(value, 10);

    if (!Number.isInteger(number) || number < range.min || number > range.max) {
      throw new Error(`Число от ${range.min} до ${range.max}.`);
    }

    return String(number);
  }

  return value;
}

export { ROLE_ID_KEYS };

export function getGuildSetting(guildId, key) {
  return settingsRepository.get(guildId, key);
}

export function getGuildSettings(guildId) {
  const stored = settingsRepository.getAll(guildId);
  const settings = {};

  for (const field of SETTINGS) {
    settings[field.key] = stored[field.key] ?? field.default;
  }

  return settings;
}

export function setGuildSetting(guildId, key, rawValue) {
  const field = SETTINGS_BY_KEY.get(key);

  if (!field) {
    throw new Error(`Неизвестная настройка: ${key}`);
  }

  const value = normalize(field, rawValue);

  if (value === '') {
    settingsRepository.remove(guildId, key);
    return field.default;
  }

  settingsRepository.set(guildId, key, value);
  return value;
}

export function resetGuildSettings(guildId) {
  settingsRepository.reset(guildId);
}

export function formatSettingValue(field, value) {
  if (field.type === 'channel') {
    return value ? `<#${value}>` : '*не задано*';
  }

  if (field.type === 'role') {
    return value ? `<@&${value}>` : '*не задано*';
  }

  if (field.type === 'boolean') {
    return value === 'true' ? '✅ Включено' : '❌ Выключено';
  }

  if (field.key === 'hero_image') {
    if (!value || value === 'random') return '🎲 Случайная';
    if (value === 'none') return '🚫 Без картинки';
    return `🖼️ ${value}`;
  }

  if (COLOR_KEYS.has(field.key)) {
    return value ? `#${value}` : `#${field.default}`;
  }

  if (BANNER_KEYS.has(field.key)) {
    if (!value) return '📄 Из конфига';
    if (value === 'none') return '🚫 Без баннера';
    return `🖼️ ${value}`;
  }

  if (!value) {
    return '*не задано*';
  }

  return value.length > 80 ? `${value.slice(0, 77)}...` : value;
}
