import { createTranslator } from 'next-intl';

import { MESSAGES } from './messages';

export const getTestTranslations = async (
  namespace: 'transactionsList' | 'transactionsByCategory',
) => createTranslator({ locale: 'en', messages: MESSAGES, namespace });
