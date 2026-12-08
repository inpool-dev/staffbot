import {
  ButtonBuilder,
  ButtonStyle,
  ContainerBuilder,
  SectionBuilder,
  TextDisplayBuilder,
  ThumbnailBuilder,
} from 'discord.js';

const PLACEHOLDER_PATTERN = /\{(\w+)\}/g;

function render(value, context) {
  if (typeof value !== 'string') {
    return value;
  }
  return value.replace(PLACEHOLDER_PATTERN, (match, key) =>
    Object.hasOwn(context, key) ? String(context[key]) : match,
  );
}

function createContext(welcome) {
  return {
    serverName: welcome.serverName,
    game: welcome.game,
    mode: welcome.mode,
    founded: welcome.founded,
    gameIp: welcome.gameIp,
  };
}

function text(content) {
  return new TextDisplayBuilder().setContent(content);
}

function randomImage(seed) {
  return `https://picsum.photos/seed/${seed}-${Math.floor(Math.random() * 1_000_000)}/512/512`;
}

function resolveHeroImage(welcome) {
  if (welcome.heroImage === false) {
    return null;
  }
  if (typeof welcome.heroImage === 'string' && welcome.heroImage.length > 0) {
    return welcome.heroImage;
  }
  return randomImage(welcome.serverName.toLowerCase().replace(/[^a-z0-9]+/g, '-'));
}

function resolveButtonUrl(button, welcome, guildId) {
  if (button.url) {
    return button.url;
  }
  if (button.play) {
    return welcome.playUrl;
  }
  const channelId =
    button.channelId ?? welcome.links?.[button.setting] ?? welcome.defaultChannelId;
  return `https://discord.com/channels/${guildId}/${channelId}`;
}

function createButton(button, welcome, guildId) {
  return new ButtonBuilder()
    .setStyle(ButtonStyle.Link)
    .setLabel(render(button.label, createContext(welcome)))
    .setURL(resolveButtonUrl(button, welcome, guildId));
}

function bulletSection(bullet, welcome, guildId, context) {
  const lines = [render(bullet.text, context), ...(bullet.extraLines ?? []).map((line) => render(line, context))];

  return new SectionBuilder()
    .addTextDisplayComponents(text(lines.join('\n')))
    .setButtonAccessory(createButton(bullet.button, welcome, guildId));
}

function heroComponent(welcome, context) {
  const lines = [
    `# ${render(welcome.hero.title, context)}`,
    '',
    ...welcome.hero.paragraphs.map((paragraph) => render(paragraph, context)),
    '',
    welcome.divider,
  ];

  const section = new SectionBuilder().addTextDisplayComponents(text(lines.join('\n')));
  const image = resolveHeroImage(welcome);

  if (image) {
    section.setThumbnailAccessory(
      new ThumbnailBuilder().setURL(image).setDescription(welcome.serverName),
    );
  }

  return section;
}

function buildCard(card, welcome, guildId, context, index) {
  const container = new ContainerBuilder().setAccentColor(welcome.accentColor);
  const textComponents = [
    index === 0 && welcome.hero ? heroComponent(welcome, context) : null,
    text(
      [
        `## ${render(card.heading, context)}`,
        '',
        render(card.subtitle, context),
        '',
        welcome.divider,
      ].join('\n'),
    ),
    ...card.bullets.map((bullet) => bulletSection(bullet, welcome, guildId, context)),
  ].filter(Boolean);

  // Sections and text displays go into one container in order.
  for (const component of textComponents) {
    if (component instanceof SectionBuilder) {
      container.addSectionComponents(component);
    } else {
      container.addTextDisplayComponents(component);
    }
  }

  if (card.footer) {
    container.addTextDisplayComponents(
      text([welcome.divider, '', ...card.footer.lines.map((line) => render(line, context))].join('\n')),
    );
  }

  return container;
}

/**
 * Builds the Components V2 payload for the welcome screen.
 * guildId is needed to turn channel buttons into Discord links.
 */
export function buildWelcomeComponents(welcome, guildId) {
  const context = createContext(welcome);
  return welcome.cards.map((card, index) => buildCard(card, welcome, guildId, context, index));
}
