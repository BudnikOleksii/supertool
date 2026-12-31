import { describe, expect, it } from 'vitest';

import { getChoice } from './get-choice';

const OPTION_LIST = [
  { value: 'en', label: 'English' },
  { value: 'uk', label: 'Ukrainian' },
];

describe('getChoice', () => {
  it('knows a value that an option has', () => {
    expect(getChoice(OPTION_LIST, 'uk')).toEqual({ status: 'known', label: 'Ukrainian' });
  });

  it('adds the description of the option to its label', () => {
    const optionList = [{ value: 'soup', label: 'Soup', description: '250 kcal' }];

    expect(getChoice(optionList, 'soup')).toEqual({ status: 'known', label: 'Soup · 250 kcal' });
  });

  it('knows an empty value that an option has', () => {
    expect(getChoice([{ value: '', label: 'All' }], '')).toEqual({ status: 'known', label: 'All' });
  });

  it.each(['', undefined])('takes the value "%s" as nothing chosen', (value) => {
    expect(getChoice(OPTION_LIST, value)).toEqual({ status: 'empty' });
  });

  it('does not know any other value', () => {
    expect(getChoice(OPTION_LIST, 'fr')).toEqual({ status: 'unknown' });
  });
});
