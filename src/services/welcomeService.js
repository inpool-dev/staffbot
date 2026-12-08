import { MessageFlags } from 'discord.js';
import { buildWelcomeComponents } from '../builders/welcomeBuilder.js';

/**
 * Sends the welcome screen, or edits the existing message when delivery.messageId is set.
 */
export async function deliverWelcome(client, welcome) {
  const channel = await client.channels.fetch(welcome.delivery.channelId);

  if (!channel?.isTextBased()) {
    throw new Error(`Channel ${welcome.delivery.channelId} is not text based.`);
  }

  const payload = {
    flags: MessageFlags.IsComponentsV2,
    components: buildWelcomeComponents(welcome, channel.guildId),
  };

  if (!welcome.delivery.messageId) {
    const message = await channel.send(payload);
    return { message, mode: 'sent' };
  }

  const existing = await channel.messages.fetch(welcome.delivery.messageId).catch(() => null);

  if (!existing) {
    const message = await channel.send(payload);
    return { message, mode: 'sent' };
  }

  const message = await existing.edit(payload);
  return { message, mode: 'edited' };
}
