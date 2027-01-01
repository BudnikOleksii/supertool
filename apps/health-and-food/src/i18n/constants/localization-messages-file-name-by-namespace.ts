import type { I18Namespace } from '@supertool/config/src/i18n/i18n-namespace';
import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';

export const LOCALIZATION_MESSAGES_FILE_NAME_BY_NAMESPACE = {
  [I18N_NAMESPACE.appFrame]: 'app-frame',
  [I18N_NAMESPACE.auth]: 'auth',
  [I18N_NAMESPACE.authSurface]: 'auth-surface',
  [I18N_NAMESPACE.deleteAccount]: 'delete-account',
  [I18N_NAMESPACE.diaryManage]: 'diary-manage',
  [I18N_NAMESPACE.diarySurface]: 'diary-surface',
  [I18N_NAMESPACE.diaryWeek]: 'diary-week',
  [I18N_NAMESPACE.dishesManage]: 'dishes-manage',
  [I18N_NAMESPACE.dishesSurface]: 'dishes-surface',
  [I18N_NAMESPACE.errorSurface]: 'error-surface',
  [I18N_NAMESPACE.profile]: 'profile',
  [I18N_NAMESPACE.recipeCalories]: 'recipe-calories',
  [I18N_NAMESPACE.recipeDelete]: 'recipe-delete',
  [I18N_NAMESPACE.recipeForm]: 'recipe-form',
  [I18N_NAMESPACE.recipeView]: 'recipe-view',
  [I18N_NAMESPACE.recipesList]: 'recipes-list',
  [I18N_NAMESPACE.recipesSurface]: 'recipes-surface',
  [I18N_NAMESPACE.session]: 'session',
  [I18N_NAMESPACE.settingsSurface]: 'settings-surface',
  [I18N_NAMESPACE.weekSurface]: 'week-surface',
} satisfies Partial<Record<I18Namespace, string>>;
