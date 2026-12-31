import { describe, expect, it } from 'vitest';

import { createMessagesLoader } from './create-messages-loader';

const FILE_MAP = new Map<string, unknown>([
  ['en/first', { title: 'Title', hint: 'Hint' }],
  ['uk/first', { title: 'Назва' }],
  ['en/second', { label: 'Label' }],
]);

const loadMessages = createMessagesLoader({
  fileNameByNamespace: { firstNamespace: 'first', secondNamespace: 'second' },
  importMessages: async (locale, fileName) => {
    const messages = FILE_MAP.get(`${locale}/${fileName}`);

    if (messages === undefined) {
      throw new Error('no such file');
    }

    return messages;
  },
});

describe('createMessagesLoader', () => {
  it('takes a missing text and a missing file from English', async () => {
    expect(await loadMessages('uk')).toEqual({
      firstNamespace: { title: 'Назва', hint: 'Hint' },
      secondNamespace: { label: 'Label' },
    });
  });

  it('fails when the English file is missing too', async () => {
    const loadBroken = createMessagesLoader({
      fileNameByNamespace: { firstNamespace: 'absent' },
      importMessages: async () => {
        throw new Error('no such file');
      },
    });

    await expect(loadBroken('en')).rejects.toThrow('no such file');
  });
});
