import 'dotenv/config';
import { Client, GatewayIntentBits } from 'discord.js';
import { rulesPage } from '../src/config/rules.js';
import { publishRules } from '../src/services/rulesService.js';

const client = new Client({ intents: [GatewayIntentBits.Guilds] });

client.once('clientReady', async () => {
  try {
    const urls = await publishRules(client, rulesPage);
    console.log(`Sent ${urls.length} message(s):`);
    for (const url of urls) {
      console.log(url);
    }
  } catch (error) {
    console.error('Failed to publish rules', error);
    process.exitCode = 1;
  } finally {
    await client.destroy();
  }
});

client.login(process.env.DISCORD_TOKEN);
