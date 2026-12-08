/**
 * Reviews page configuration.
 * The channel is selected in /settings -> 📁 Каналы -> Канал отзывов.
 */
export const reviews = {
  // Fallback channel when the setting is empty.
  channelId: '',

  panelColor: 0x2b2d31,
  cardColor: 0xeb459e,
  reportColor: 0xed4245,

  emojis: {
    title: '★',
    review: '📝',
    report: '⚠️',
  },

  panel: {
    title: 'Система отзывов',
    subtitle: '**xxx Role Play** · оставьте мнение о работе коллег',
    stepsTitle: 'Как это работает',
    steps: [
      'Нажмите **Оставить отзыв**',
      'Выберите пользователя',
      'Поставьте оценку от 1 до 5 ★',
      'Напишите короткий комментарий',
    ],
    note: 'Отзывы видны всем · жалобы рассматривает модерация',
    footer: 'xxx Reviews · ваше мнение важно',
    buttonLabel: 'Оставить отзыв',
  },

  ratings: [
    { value: '1', stars: '★☆☆☆☆', label: 'Ужасно' },
    { value: '2', stars: '★★☆☆☆', label: 'Плохо' },
    { value: '3', stars: '★★★☆☆', label: 'Нормально' },
    { value: '4', stars: '★★★★☆', label: 'Хорошо' },
    { value: '5', stars: '★★★★★', label: 'Превосходно' },
  ],

  comment: {
    min: 5,
    max: 1000,
  },
};
