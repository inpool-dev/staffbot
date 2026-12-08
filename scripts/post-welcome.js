import 'dotenv/config';
import { Client, GatewayIntentBits } from 'discord.js';
import { welcome } from '../src/config/welcome.js';
import { deliverWelcome } from '../src/services/welcomeService.js';

const client = new Client({ intents: [GatewayIntentBits.Guilds] });

client.once('clientReady', async () => {
  try {
    const { message, mode } = await deliverWelcome(client, welcome);
    console.log(`${mode}: ${message.url}`);
  } catch (error) {
    console.error('Failed to deliver welcome screen', error);
    process.exitCode = 1;
  } finally {
    await client.destroy();
  }
});

client.login(process.env.DISCORD_TOKEN);
