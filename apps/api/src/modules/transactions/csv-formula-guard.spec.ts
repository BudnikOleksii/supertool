import { describe, expect, it } from 'vitest';

import { addFormulaGuard, removeFormulaGuard } from './csv-formula-guard';

const FORMULA_TEXT_LIST = [
  '=x',
  '+x',
  '-x',
  '@x',
  '\tx',
  '\rx',
  '  =x',
  '  +x',
  '  -x',
  '  @x',
  '\u00A0=x',
  '\u00A0+x',
  '\u00A0-x',
  '\u00A0@x',
];
const APOSTROPHE_FORMULA_TEXT_LIST = FORMULA_TEXT_LIST.flatMap((text) => [`'${text}`, `''${text}`]);
const PLAIN_TEXT_LIST = ["'90s", "'Food", "'", '', 'Food'];

describe('addFormulaGuard', () => {
  it.each([
    ["'=Food", "''=Food"],
    ["''=Food", "'''=Food"],
  ])('writes %j as %j', (text, expected) => {
    expect(addFormulaGuard(text)).toBe(expected);
  });

  it.each([...FORMULA_TEXT_LIST, ...APOSTROPHE_FORMULA_TEXT_LIST])(
    'puts one apostrophe before %j',
    (text) => {
      expect(addFormulaGuard(text)).toBe(`'${text}`);
    },
  );

  it.each(PLAIN_TEXT_LIST)('leaves %j as it is', (text) => {
    expect(addFormulaGuard(text)).toBe(text);
  });
});

describe('removeFormulaGuard', () => {
  it.each(FORMULA_TEXT_LIST)('takes the apostrophe before %j away', (text) => {
    expect(removeFormulaGuard(`'${text}`)).toBe(text);
  });

  it.each([...PLAIN_TEXT_LIST, '=Food'])('leaves %j as it is', (text) => {
    expect(removeFormulaGuard(text)).toBe(text);
  });
});

describe('removeFormulaGuard after addFormulaGuard', () => {
  it.each([...FORMULA_TEXT_LIST, ...APOSTROPHE_FORMULA_TEXT_LIST, ...PLAIN_TEXT_LIST, '=Food'])(
    'gives %j again',
    (text) => {
      expect(removeFormulaGuard(addFormulaGuard(text))).toBe(text);
    },
  );
});
