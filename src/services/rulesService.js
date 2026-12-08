import { fileURLToPath } from 'node:url';
import { EmbedBuilder } from 'discord.js';

const LINE_PATH = fileURLToPath(new URL('../../assets/line.png', import.meta.url));
const LINE_URL = 'attachment://line.png';

const DEFAULT_COLOR = 0x2b2d31;
const DEFAULT_EMOJIS = { rule: '💬', punishment: '🧩', term: '⏰' };

function lineFiles() {
  return [{ attachment: LINE_PATH, name: 'line.png' }];
}

function withLine(embed) {
  return embed.setImage(LINE_URL);
}

function cardColor(page) {
  return Number.isInteger(page.cardColor) ? page.cardColor : DEFAULT_COLOR;
}

function icons(page) {
  return { ...DEFAULT_EMOJIS, ...(page.emojis ?? {}) };
}

export function buildHeaderEmbed(page) {
  return withLine(
    new EmbedBuilder()
      .setColor(cardColor(page))
      .setTitle(page.header.title)
      .setDescription(page.header.description),
  );
}

function boxed(value) {
  return `\`\`\`\n${value}\n\`\`\``;
}

export function buildRuleEmbed(rule, page) {
  const emoji = icons(page);

  return withLine(
    new EmbedBuilder()
      .setColor(cardColor(page))
      .setDescription(`> ### ${emoji.rule} Правило - ${rule.id}\n\n${boxed(rule.text)}`)
      .addFields(
        { name: `${emoji.punishment} Наказание`, value: boxed(rule.punishment), inline: true },
        { name: `${emoji.term} Срок`, value: boxed(rule.term), inline: true },
      ),
  );
}

export function buildBannerEmbed(section, page) {
  return new EmbedBuilder()
    .setColor(cardColor(page))
    .setTitle(section.bannerTitle)
    .setImage(section.bannerUrl);
}

export function buildOutroEmbed(page) {
  const emoji = icons(page);

  return withLine(
    new EmbedBuilder()
      .setColor(cardColor(page))
      .setDescription(`> ### ${emoji.report ?? ''} ${page.outro.title}\n\n${boxed(page.outro.text)}`),
  );
}

export function chunk(items, size) {
  const chunks = [];

  for (let index = 0; index < items.length; index += size) {
    chunks.push(items.slice(index, index + size));
  }

  return chunks;
}

async function deletePrevious(channel, ids = []) {
  for (const id of ids) {
    const message = await channel.messages.fetch(id).catch(() => null);
    if (message) {
      await message.delete().catch(() => {});
    }
  }
}

/**
 * Sends the rules page: one header message, then one message per section
 * (optional banner message before a section), rules grouped up to 10 embeds.
 * line.png is attached as the bottom image of every text embed so cards
 * have the same width and a divider.
 */
export async function publishRules(client, page) {
  const channel = await client.channels.fetch(page.channelId).catch(() => null);

  if (!channel?.isTextBased()) {
    throw new Error('Канал для правил не найден.');
  }

  await deletePrevious(channel, page.cleanupMessageIds);

  const sent = [];
  sent.push(
    await channel.send({ embeds: [buildHeaderEmbed(page)], files: lineFiles() }),
  );

  for (const section of page.sections) {
    if (section.bannerUrl) {
      sent.push(await channel.send({ embeds: [buildBannerEmbed(section, page)] }));
    }

    const embeds = section.rules.map((rule) => buildRuleEmbed(rule, page));

    for (const group of chunk(embeds, 10)) {
      sent.push(await channel.send({ embeds: group, files: lineFiles() }));
    }
  }

  if (page.outro) {
    sent.push(
      await channel.send({ embeds: [buildOutroEmbed(page)], files: lineFiles() }),
    );
  }

  return sent.map((message) => message.url);
}
