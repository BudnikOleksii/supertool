import type { I18Namespace } from '@supertool/config/src/i18n/i18n-namespace';
import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';

export const LOCALIZATION_MESSAGES_FILE_NAME_BY_NAMESPACE = {
  [I18N_NAMESPACE.appFrame]: 'app-frame',
  [I18N_NAMESPACE.auth]: 'auth',
  [I18N_NAMESPACE.authSurface]: 'auth-surface',
  [I18N_NAMESPACE.diarySurface]: 'diary-surface',
  [I18N_NAMESPACE.errorSurface]: 'error-surface',
  [I18N_NAMESPACE.session]: 'session',
} satisfies Partial<Record<I18Namespace, string>>;
