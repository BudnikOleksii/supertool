import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { describe, expect, it } from 'vitest';

import { IsNulFree } from './is-nul-free.decorator';

const CUSTOM_MESSAGE = 'Remove the character that cannot be stored';

class NulFreeFixtureDto {
  @IsNulFree()
  note!: unknown;
}

class NulFreeListFixtureDto {
  @IsNulFree({ each: true })
  note!: unknown;
}

class CustomMessageFixtureDto {
  @IsNulFree({ message: CUSTOM_MESSAGE })
  note!: unknown;
}

const validateNote = async (fixtureDto: new () => object, note: unknown): Promise<string[]> => {
  const errorList = await validate(plainToInstance(fixtureDto, { note }));

  return errorList.flatMap((error) => Object.values(error.constraints ?? {}));
};

describe('IsNulFree', () => {
  it.each([
    ['at the start', '\u0000ab'],
    ['in the middle', 'a\u0000b'],
    ['at the end', 'ab\u0000'],
  ])('rejects U+0000 %s and names the property', async (_position, note) => {
    const actualMessageList = await validateNote(NulFreeFixtureDto, note);

    expect(actualMessageList).toEqual(['note must not contain the character U+0000']);
  });

  it('rejects a list with one such element and names the list', async () => {
    const actualMessageList = await validateNote(NulFreeListFixtureDto, ['ab', 'a\u0000b']);

    expect(actualMessageList).toEqual(['note must not contain the character U+0000']);
  });

  it('accepts a list without such an element', async () => {
    const actualMessageList = await validateNote(NulFreeListFixtureDto, ['ab', 'a\u0001b']);

    expect(actualMessageList).toEqual([]);
  });

  it('prefers the message that the DTO passes', async () => {
    const actualMessageList = await validateNote(CustomMessageFixtureDto, 'a\u0000b');

    expect(actualMessageList).toEqual([CUSTOM_MESSAGE]);
  });

  it.each([
    ['an empty string', ''],
    ['a tab', 'a\tb'],
    ['line breaks', 'a\r\nb\nc'],
    ['U+0001', 'a\u0001b'],
    ['U+007F', 'a\u007Fb'],
    ['the six typed characters of the escape', String.raw`a\u0000b`],
    ['undefined', undefined],
    ['null', null],
    ['a number', 0],
  ])('accepts %s', async (_description, note) => {
    const actualMessageList = await validateNote(NulFreeFixtureDto, note);

    expect(actualMessageList).toEqual([]);
  });
});
