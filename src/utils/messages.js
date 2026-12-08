const HELLO_REPLIES = [
  'Hello! 👋',
  'Hi there!',
  'Hey! Nice to see you.',
  'Привет! 👋',
  'Hello, friend. How can I help?',
];

export function pickHelloReply() {
  const index = Math.floor(Math.random() * HELLO_REPLIES.length);
  return HELLO_REPLIES[index];
}

export function renderTemplate(template, values) {
  return template.replace(/\{(\w+)\}/g, (match, key) =>
    Object.hasOwn(values, key) ? String(values[key]) : match,
  );
}
