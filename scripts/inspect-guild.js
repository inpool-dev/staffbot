import 'dotenv/config';
import { Client, GatewayIntentBits } from 'discord.js';

const client = new Client({ intents: [GatewayIntentBits.Guilds] });

client.once('ready', async () => {
  const guild = await client.guilds.fetch(process.env.DISCORD_GUILD_ID);
  const channels = await guild.channels.fetch();

  for (const channel of channels.values()) {
    console.log(`${channel.type}\t${channel.id}\t#${channel.name}\tparent=${channel.parent?.name ?? ''}`);
  }

  await client.destroy();
});

client.login(process.env.DISCORD_TOKEN);
