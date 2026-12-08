# Discord Bot

Staff bot on Node.js + discord.js v14: reviews, giveaways, Steam linking and a warn (moderation) system with logs and history.

## Structure

```
src/
├── index.js                  # Startup: load events, commands, login
├── config/
│   └── config.js             # Environment configuration
├── core/
│   ├── client.js             # Client factory (intents, collections)
│   ├── loader.js             # Recursive file loader + ESM importer
│   └── logger.js             # Leveled logger
├── handlers/
│   ├── commandHandler.js     # Loads commands into client.commands
│   └── eventHandler.js       # Binds event modules to the client
├── events/
│   ├── ready.js              # Login confirmation
│   ├── messageCreate.js      # Text messages -> messageService
│   ├── interactionCreate.js  # Slash commands
│   └── clientError.js        # Client error logging
├── commands/
│   ├── administration/
│   │   └── settings.js       # /settings
│   ├── general/
│   │   └── review.js         # /review
│   ├── giveaways/
│   │   ├── giveaway.js       # /giveaway
│   │   └── steam.js          # /steam
│   └── moderation/
│       ├── warn.js           # /warn
│       ├── unwarn.js         # /unwarn
│       └── warns.js          # /warns
├── services/
│   ├── messageService.js     # Greeting + prefix command routing
│   └── commandService.js     # Slash command registration
├── utils/
│   ├── constants.js          # Shared constants
│   ├── helpers.js            # Text parsing helpers
│   └── messages.js           # Reply templates
└── scripts/
    └── deploy-commands.js    # Manual slash command registration
```

## Setup

1. Create the bot at https://discord.com/developers/applications.
2. Copy `.env.example` to `.env` and fill `DISCORD_TOKEN` and `DISCORD_CLIENT_ID`.
3. In **Bot** settings enable **SERVER MEMBERS INTENT** (needed for role-based warns) and **MESSAGE CONTENT INTENT**.
4. Install dependencies:

```bash
npm install
```

5. Start the bot:

```bash
npm start
```

`/settings` is restricted to a hard-coded user ID list in `src/config/config.js` (`settingsUserIds`). Override it with the `SETTINGS_USER_IDS` environment variable (comma-separated Discord user IDs).

For development with auto-restart:

```bash
npm run dev
```

## Intents

Enable in the Developer Portal before starting:

- **MESSAGE CONTENT INTENT** — reading plain text messages.
- **SERVER MEMBERS INTENT** — listing members of a role for `/warn`.

Without the members intent, warns to a whole role fail.

## Slash commands

Register them once:

```bash
npm run deploy
```

Set `DISCORD_GUILD_ID` for instant guild-scoped registration. Without it, commands register globally and can take up to an hour to appear.

You can also set `AUTO_REGISTER_COMMANDS=true` to register on every startup.

## Welcome screen

The welcome message is fully config-driven.

- `src/config/welcome.js` — server name, texts, colors, image, links, target channel and message.
- `src/builders/welcomeBuilder.js` — builds Components V2 (buttons next to text).
- `src/services/welcomeService.js` — sends the message or edits an existing one.

Rebrand for another server by editing only `src/config/welcome.js`: change `serverName`, `game`, `mode`, `founded`, `gameIp`, the texts and button links. Placeholders `{serverName}`, `{game}`, `{mode}`, `{founded}`, `{gameIp}` are replaced automatically.

```bash
npm run welcome
```

`delivery.messageId` edits that message. Set it to `null` to send a new one. `heroImage` accepts `null` (random), a URL, or `false` (no image).

## Settings (`/settings`)

`/settings` opens an ephemeral management panel. Access is restricted to the user IDs in `settingsUserIds` (`src/config/config.js`), no role or permission bypass.

- Dropdown: pick any setting.
- Channel settings: native channel select menu.
- Text settings: modal window.
- Boolean settings: toggled on select.
- Buttons: publish welcome, reset all, close.
- Values are stored per guild in SQLite (`data/bot.sqlite`).

Settings include welcome channel/message, rules, content, applications, complaints, support, updates, dev blog channels, prefix, server name, game, mode, founding date, server IP, play link, welcome image, and the `hello` reply toggle.

Channel settings are used by the welcome buttons. Press **Опубликовать welcome** to rebuild and publish the welcome message from the database.

Code:

- `src/database/` — SQLite connection and settings repository
- `src/settings/` — field schema, validation, defaults
- `src/ui/settingsPanel.js` — panel, select menus, modals
- `src/interactions/settings.js` — component and modal routing
- `src/commands/administration/settings.js` — the slash command

## Giveaways

`/giveaway` opens the setup menu (requires **Manage Server**):

- Edit **title**, **description**, **prizes** (one per line) and **duration** via buttons and modals.
- Pick the target channel with a channel select menu.
- **Опубликовать** sends a separate embed to the selected channel and resets the draft.

The published embed shows title, description, prizes, winner/participant counts, duration and end time. Its only action is **Участвовать**: if the user has no SteamID, a linking modal opens and the user joins automatically after saving.

- Ending is automatic by timer and restored after bot restart. **Перерозыгрыш** picks new winners from the same entries.
- Winners and their SteamID64 are stored in SQLite for future automatic prize delivery.

SteamID attachment:

- Button **SteamID** or `/steam link` — modal accepting SteamID64, `STEAM_0:1:...`, `[U:1:...]` or a profile link.
- `/steam view`, `/steam unlink`.
- Participation requires a linked SteamID; clicking **Участвовать** while unlinked opens the linking modal and joins automatically after saving.

Database tables: `steam_accounts`, `giveaways`, `giveaway_prizes`, `giveaway_entries`, `giveaway_winners` in `data/bot.sqlite`.

Code: `src/database/giveawayRepository.js`, `src/database/steamRepository.js`, `src/giveaways/giveawayService.js`, `src/ui/giveawayView.js`, `src/interactions/giveaway.js`.

## Warns (moderation)

- `/warn` — pick users and/or roles, then a modal with type (`Warn` = 1.0 or `0.5`), amount 1–10 and a required reason.
- `/unwarn user` — select one or several active warns, or remove all, with a reason.
- `/warns user` — active counters (`Warn: x/3`, `0.5: x/3`), current list, plus history for all time / month / week with pagination.

Behavior:

- Three active `0.5` warns merge into one `Warn` automatically (`Слияние 0.5 × 3`).
- A log card is posted to the warn log channel on every issue and removal; original cards are never edited.
- When a member reaches 3 full `Warn`s, an alert with an **Обработать** button is posted to the same channel.
- Settings group **🛡️ Модерация**: log channel, ping role, command access roles, alert button access.

Tables: `warns`, `warn_alerts` in `data/bot.sqlite`.

Code: `src/database/warnRepository.js`, `src/services/warnService.js`, `src/ui/warnView.js`, `src/interactions/warn.js`.

## Adding commands

Create a file under `src/commands/<category>/`, export:

```js
import { SlashCommandBuilder } from 'discord.js';

export default {
  data: new SlashCommandBuilder()
    .setName('example')
    .setDescription('Example command'),

  async execute(client, interaction) {
    await interaction.reply('Hello from example');
  },

  async executeMessage(client, message) {
    await message.reply('Hello from example');
  },
};
```

The loader picks it up automatically. `executeMessage` is optional and enables the `!example` text variant.
