import { describe, expect, it } from 'vitest';

import enSwitch from '../../messages/en/period-select.json';
import enList from '../../messages/en/transactions-list.json';
import ukSwitch from '../../messages/uk/period-select.json';
import ukList from '../../messages/uk/transactions-list.json';

const TEXT_LIST = [
  { language: 'English', switchText: enSwitch.allMonths, list: enList },
  { language: 'Ukrainian', switchText: ukSwitch.allMonths, list: ukList },
];
const MONTH_OR_PERIOD = /month|period|місяц|період/iu;

describe('the texts of the list of all months', () => {
  it('names the switch in both languages', () => {
    expect(TEXT_LIST.map(({ switchText }) => switchText)).toEqual(['All months', 'Усі місяці']);
  });

  it('names the search in all months in both languages', () => {
    expect(TEXT_LIST.map(({ list }) => list.searchInAllMonths)).toEqual([
      'Search in all months',
      'Шукати в усіх місяцях',
    ]);
  });

  it.each(TEXT_LIST)('speak of no month and no period in $language', ({ list }) => {
    const shownTextList = [
      list.empty.allMonthsTitle,
      list.empty.allMonthsDescription,
      list.noMatches.title,
      list.noMatches.description,
      list.noSearchMatches.title,
      list.noSearchMatches.allMonthsDescription,
      list.error.title,
      list.error.allMonthsDescription,
    ];

    expect(shownTextList.filter((text) => MONTH_OR_PERIOD.test(text))).toEqual([]);
  });

  it('are the agreed ones', () => {
    expect(
      TEXT_LIST.map(({ list }) => [
        list.empty.allMonthsTitle,
        list.empty.allMonthsDescription,
        list.noSearchMatches.allMonthsDescription,
        list.error.allMonthsDescription,
      ]),
    ).toEqual([
      [
        'No transactions yet',
        'Once you add transactions, they will show up here.',
        'None of your notes match your search. Try a different term or clear the search.',
        'Something went wrong while loading your transactions. Please try again.',
      ],
      [
        'Ще немає транзакцій',
        'Коли ви додасте транзакції, вони з’являться тут.',
        'Жодна нотатка не відповідає запиту. Спробуйте інший запит або очистіть пошук.',
        'Під час завантаження транзакцій сталася помилка. Спробуйте ще раз.',
      ],
    ]);
  });
});
