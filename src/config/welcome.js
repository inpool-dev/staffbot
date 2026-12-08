/**
 * Welcome screen configuration.
 *
 * To rebrand the message for another server, change the values in this file.
 * Every text supports placeholders: {serverName}, {game}, {mode}, {founded}, {gameIp}.
 *
 * Button rules:
 *   { label }                      -> link to defaultChannelId
 *   { label, channelId }           -> link to that channel
 *   { label, setting }             -> link to the channel stored in /settings
 *   { label, url }                 -> external link
 *   { label, play: true }          -> link to playUrl
 *
 * heroImage:
 *   null            -> random image
 *   'https://...'   -> fixed image
 *   false           -> no image
 */

const MAIN_CHANNEL_ID = '1579158739372474550';

export const welcome = {
  delivery: {
    channelId: '1579161103546585118',
    // Existing message to edit. Set to null to send a new one.
    messageId: '1579162858011230431',
  },

  // Branding
  serverName: 'xxxRP',
  game: "Garry's Mod",
  mode: 'DarkRP',
  founded: '04.12.2023',
  gameIp: 'xxx.xxx.xxx.xxx:27015',
  accentColor: 0x7b2fc4,
  divider: '─────────────────────',

  // Assets and links
  heroImage: null,
  defaultChannelId: MAIN_CHANNEL_ID,
  playUrl: 'https://store.steampowered.com/app/4000/Garrys_Mod/',
  links: {},

  hero: {
    title: 'Добро пожаловать в {serverName}!',
    paragraphs: [
      'Рады видеть тебя на нашем сервере {game} в режиме {mode}! Здесь ты можешь окунуться в атмосферу {serverName}, познакомиться с новыми людьми и создать свою уникальную историю.',
      'Наш проект начал свой путь ещё **{founded}**. За это время мы пережили многое – как падения, так и взлёты, но продолжаем развиваться вместе с вами.',
      '**Спасибо, что выбрал наш сервер! Желаем приятной игры!**',
    ],
  },

  cards: [
    {
      heading: '1. Начало игры',
      subtitle: 'Всё, что нужно знать перед заходом на сервер.',
      bullets: [
        {
          text: '• Чтобы избежать неприятных ситуаций и наказаний, обязательно ознакомься с **правилами сервера**.',
          button: { label: '📘 Правила', setting: 'rules_channel_id' },
        },
        {
          text: '• Не хочешь видеть чёрно-фиолетовые текстуры и ERROR вместо моделей? Скачай **контент нашего сервера**.',
          button: { label: '📦 Контент', setting: 'content_channel_id' },
        },
        {
          text: '• Хочешь зайти на сервер? Просто нажми на кнопку справа!',
          extraLines: ['IP сервера: `{gameIp}`'],
          button: { label: '🎮 Играть', play: true },
        },
      ],
    },
    {
      heading: '2. Администрация и поддержка',
      subtitle: 'Здесь тебе всегда готовы помочь.',
      bullets: [
        {
          text: '• Хочешь попробовать себя в роли администратора и стать частью нашей команды? **Оставляй заявку!**',
          button: { label: '⚡ Подать заявку', setting: 'apply_channel_id' },
        },
        {
          text: '• Если у тебя есть **жалоба на игрока или администратора**, которую не удалось разобрать на сервере, обратись в этот раздел.',
          button: { label: '📋 Жалобы', setting: 'complaints_channel_id' },
        },
        {
          text: '• Возникла проблема, нашёл баг или просто появился вопрос? Обращайся в **техническую поддержку**, постараемся помочь!',
          button: { label: '🛠 Помощь', setting: 'help_channel_id' },
        },
      ],
    },
    {
      heading: '3. Развитие проекта',
      subtitle: 'Будь в курсе того, что происходит в {serverName}.',
      bullets: [
        {
          text: '• Чтобы не пропускать изменения и дополнения в **правилах сервера**, следи за этим каналом.',
          button: { label: '📝 UPD правил', setting: 'updates_channel_id' },
        },
        {
          text: '• У основателя проекта есть **свой блог**, в котором он делится планами, рассказывает о грядущих обновлениях и просто выкладывает свои мысли.',
          button: { label: '📢 DEV-блог', setting: 'devblog_channel_id' },
        },
      ],
      footer: {
        lines: [
          '**Увидимся на сервере! 💜**',
          '© {serverName} 2023 – 2026 • Спасибо, что остаёшься с нами.',
        ],
      },
    },
  ],
};
