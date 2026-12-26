import { createRequestConfig } from '@supertool/app-shell/src/i18n/create-request-config';

import { getMessagesByLocale } from './utils/get-messages-by-locale';

export default createRequestConfig(getMessagesByLocale);
