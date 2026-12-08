import { GREETING_PATTERN } from './constants.js';

export function isGreeting(text) {
  return GREETING_PATTERN.test(text ?? '');
}

export function stripPrefix(content, prefix) {
  if (!prefix || !content.startsWith(prefix)) {
    return null;
  }
  return content.slice(prefix.length).trim();
}

export function parseCommandInput(raw) {
  const [name = '', ...args] = raw.trim().split(/\s+/);
  return { name: name.toLowerCase(), args };
}
