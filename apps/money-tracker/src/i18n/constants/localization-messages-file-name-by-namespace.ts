import type { I18Namespace } from '@supertool/config/src/i18n/i18n-namespace';
import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';

export const LOCALIZATION_MESSAGES_FILE_NAME_BY_NAMESPACE: Record<I18Namespace, string> = {
  [I18N_NAMESPACE.analytics]: 'analytics',
  [I18N_NAMESPACE.authShared]: 'auth-shared',
  [I18N_NAMESPACE.bulkDelete]: 'bulk-delete',
  [I18N_NAMESPACE.categoriesPage]: 'categories-page',
  [I18N_NAMESPACE.category]: 'category',
  [I18N_NAMESPACE.dashboardPage]: 'dashboard-page',
  [I18N_NAMESPACE.homePage]: 'home-page',
  [I18N_NAMESPACE.navigation]: 'navigation',
  [I18N_NAMESPACE.onboarding]: 'onboarding',
  [I18N_NAMESPACE.onboardingPage]: 'onboarding-page',
  [I18N_NAMESPACE.periodSelect]: 'period-select',
  [I18N_NAMESPACE.session]: 'session',
  [I18N_NAMESPACE.settingsPage]: 'settings-page',
  [I18N_NAMESPACE.signInPage]: 'sign-in-page',
  [I18N_NAMESPACE.signUpPage]: 'sign-up-page',
  [I18N_NAMESPACE.transactionDelete]: 'transaction-delete',
  [I18N_NAMESPACE.transactionForm]: 'transaction-form',
  [I18N_NAMESPACE.transactionsByCategory]: 'transactions-by-category',
  [I18N_NAMESPACE.transactionsByCategoryPage]: 'transactions-by-category-page',
  [I18N_NAMESPACE.transactionsExport]: 'transactions-export',
  [I18N_NAMESPACE.transactionsImport]: 'transactions-import',
  [I18N_NAMESPACE.transactionsImportPage]: 'transactions-import-page',
  [I18N_NAMESPACE.transactionsList]: 'transactions-list',
  [I18N_NAMESPACE.transactionsPage]: 'transactions-page',
};
