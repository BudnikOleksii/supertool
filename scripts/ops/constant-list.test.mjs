import { describe, expect, it } from 'vitest';

import { parseConstantValueList } from './constant-list.mjs';

const VALID_SOURCE = `import type { Something } from './something';

export const OPTION = {
  Light: 'light',
  'dark-blue': 'dark-blue',
} as const;

export const OPTION_LIST = Object.values(OPTION);
`;

const parseOptionList = (source) => parseConstantValueList({ source, constantName: 'OPTION_LIST' });

describe('parseConstantValueList', () => {
  it('returns the values of the object the list is built from', () => {
    expect(parseOptionList(VALID_SOURCE)).toEqual(['light', 'dark-blue']);
  });

  it('accepts one line and no trailing comma', () => {
    const source = `const OPTION = { A: 'a', B: "b" } as const;\nexport const OPTION_LIST = Object.values(OPTION);`;

    expect(parseOptionList(source)).toEqual(['a', 'b']);
  });

  it.each([
    ['the list is missing', VALID_SOURCE.replace('OPTION_LIST', 'OTHER_LIST')],
    ['the list is built another way', VALID_SOURCE.replace('Object.values', 'Object.keys')],
    ['the list is narrowed', VALID_SOURCE.replace('(OPTION)', '(OPTION).slice(1)')],
    ['the object is missing', VALID_SOURCE.replace('const OPTION =', 'const OTHER =')],
    ['the object has a spread', VALID_SOURCE.replace("Light: 'light'", '...OTHER')],
    ['a value is not a string literal', VALID_SOURCE.replace("'light'", 'LIGHT')],
    ['an entry is commented out', VALID_SOURCE.replace('Light:', '// Light:')],
    ['the object is empty', VALID_SOURCE.replace(/\{\n.*\n.*\n\} as/u, '{} as')],
  ])('throws with the constant name when %s', (_reason, source) => {
    expect(source).not.toBe(VALID_SOURCE);
    expect(() => parseOptionList(source)).toThrow(/OPTION_LIST/u);
  });
});
