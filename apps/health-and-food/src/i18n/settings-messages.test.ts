import { describe, expect, it } from 'vitest';

import { getMessagesByLocale } from './utils/get-messages-by-locale';

const getTextList = (value: unknown): string[] =>
  typeof value === 'object' && value !== null
    ? Object.values(value).flatMap((child) => getTextList(child))
    : [String(value)];

const TOOL_NAME_LIST_BY_LOCALE = {
  en: ['Money Tracker', 'Health and Food'],
  uk: ['Трекер грошей', "Здоров'я та харчування"],
} as const;

describe('the texts of the settings', () => {
  it.each(['en', 'uk'] as const)('mention no currency in %s', async (locale) => {
    const { profile, settingsSurface, deleteAccount, auth } = await getMessagesByLocale(locale);
    const textList = getTextList({ profile, settingsSurface, deleteAccount, auth });

    expect(textList).not.toEqual([]);
    expect(textList.filter((text) => /currenc|валют/iu.test(text))).toEqual([]);
  });

  // Money Tracker shows the same two texts: `pnpm i18n:parity` compares them.
  it.each(['en', 'uk'] as const)('name both tools before a deletion in %s', async (locale) => {
    const messages = await getMessagesByLocale(locale);

    for (const toolName of TOOL_NAME_LIST_BY_LOCALE[locale]) {
      expect(messages).toMatchObject({
        deleteAccount: { description: expect.stringContaining(toolName) },
        settingsSurface: { dangerZoneDescription: expect.stringContaining(toolName) },
      });
    }
  });
});
