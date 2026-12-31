import { createMessagesLoader } from '@supertool/app-shell/src/i18n/create-messages-loader';

import { LOCALIZATION_MESSAGES_FILE_NAME_BY_NAMESPACE } from '../constants/localization-messages-file-name-by-namespace';

export const getMessagesByLocale = createMessagesLoader({
  fileNameByNamespace: LOCALIZATION_MESSAGES_FILE_NAME_BY_NAMESPACE,
  importMessages: async (locale, fileName) => {
    const messagesModule = await import(`../../../messages/${locale}/${fileName}.json`);

    return messagesModule.default;
  },
});
