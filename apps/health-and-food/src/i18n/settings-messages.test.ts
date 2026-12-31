import { describe, expect, it } from 'vitest';

import type { LocaleCode } from '@supertool/config/src/i18n/locales';
import { LOCALE_CODE_LIST } from '@supertool/config/src/i18n/locales';

import { getMessagesByLocale } from './utils/get-messages-by-locale';

const getTextList = (value: unknown): string[] =>
  typeof value === 'object' && value !== null
    ? Object.values(value).flatMap((child) => getTextList(child))
    : [String(value)];

const DELETION_PHRASE_LIST_BY_LOCALE = {
  en: ['Money Tracker', 'Health and Food', 'cannot be undone'],
  uk: ['Трекер грошей', "Здоров'я та харчування", 'неможливо скасувати'],
} satisfies Record<LocaleCode, readonly string[]>;

describe('the texts of the settings', () => {
  it.each(LOCALE_CODE_LIST)('mention no currency in %s', async (locale) => {
    const { profile, settingsSurface, deleteAccount, auth } = await getMessagesByLocale(locale);
    const textList = getTextList({ profile, settingsSurface, deleteAccount, auth });

    expect(textList).not.toEqual([]);
    expect(textList.filter((text) => /currenc|валют/iu.test(text))).toEqual([]);
  });

  it.each(LOCALE_CODE_LIST)(
    'say before a deletion what is lost and that it is final in %s',
    async (locale) => {
      const messages = await getMessagesByLocale(locale);

      for (const phrase of DELETION_PHRASE_LIST_BY_LOCALE[locale]) {
        expect(messages).toMatchObject({
          deleteAccount: { description: expect.stringContaining(phrase) },
          settingsSurface: { dangerZoneDescription: expect.stringContaining(phrase) },
        });
      }
    },
  );
});
