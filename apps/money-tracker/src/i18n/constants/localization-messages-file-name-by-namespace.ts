import type { I18Namespace } from '@supertool/config/src/i18n/i18n-namespace';
import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';

export const LOCALIZATION_MESSAGES_FILE_NAME_BY_NAMESPACE: Record<
  Exclude<
    I18Namespace,
    | typeof I18N_NAMESPACE.diaryManage
    | typeof I18N_NAMESPACE.diarySurface
    | typeof I18N_NAMESPACE.diaryWeek
    | typeof I18N_NAMESPACE.dishesManage
    | typeof I18N_NAMESPACE.dishesSurface
    | typeof I18N_NAMESPACE.recipeCalories
    | typeof I18N_NAMESPACE.recipeDelete
    | typeof I18N_NAMESPACE.recipeForm
    | typeof I18N_NAMESPACE.recipeView
    | typeof I18N_NAMESPACE.recipesList
    | typeof I18N_NAMESPACE.recipesSurface
    | typeof I18N_NAMESPACE.weekSurface
  >,
  string
> = {
  [I18N_NAMESPACE.analytics]: 'analytics',
  [I18N_NAMESPACE.appFrame]: 'app-frame',
  [I18N_NAMESPACE.auth]: 'auth',
  [I18N_NAMESPACE.authSurface]: 'auth-surface',
  [I18N_NAMESPACE.bulkDelete]: 'bulk-delete',
  [I18N_NAMESPACE.categoriesManage]: 'categories-manage',
  [I18N_NAMESPACE.categoriesSurface]: 'categories-surface',
  [I18N_NAMESPACE.category]: 'category',
  [I18N_NAMESPACE.dashboardSurface]: 'dashboard-surface',
  [I18N_NAMESPACE.deleteAccount]: 'delete-account',
  [I18N_NAMESPACE.errorSurface]: 'error-surface',
  [I18N_NAMESPACE.landingSurface]: 'landing-surface',
  [I18N_NAMESPACE.onboarding]: 'onboarding',
  [I18N_NAMESPACE.onboardingSurface]: 'onboarding-surface',
  [I18N_NAMESPACE.periodSelect]: 'period-select',
  [I18N_NAMESPACE.profile]: 'profile',
  [I18N_NAMESPACE.recurringTransactionForm]: 'recurring-transaction-form',
  [I18N_NAMESPACE.recurringTransactionManage]: 'recurring-transaction-manage',
  [I18N_NAMESPACE.recurringTransactionsList]: 'recurring-transactions-list',
  [I18N_NAMESPACE.recurringTransactionsSurface]: 'recurring-transactions-surface',
  [I18N_NAMESPACE.session]: 'session',
  [I18N_NAMESPACE.settingsSurface]: 'settings-surface',
  [I18N_NAMESPACE.transactionDelete]: 'transaction-delete',
  [I18N_NAMESPACE.transactionForm]: 'transaction-form',
  [I18N_NAMESPACE.transactionsByCategory]: 'transactions-by-category',
  [I18N_NAMESPACE.transactionsExport]: 'transactions-export',
  [I18N_NAMESPACE.transactionsImport]: 'transactions-import',
  [I18N_NAMESPACE.transactionsList]: 'transactions-list',
  [I18N_NAMESPACE.transactionsSurface]: 'transactions-surface',
};
