import type { ObjectValuesUnion } from '@supertool/core/src/primitives/utility-types/object-values-union';

export const I18N_NAMESPACE = {
  analytics: 'analytics',
  authShared: 'authShared',
  bulkDelete: 'bulkDelete',
  categoriesManage: 'categoriesManage',
  categoriesPage: 'categoriesPage',
  category: 'category',
  dashboardPage: 'dashboardPage',
  deleteAccount: 'deleteAccount',
  homePage: 'homePage',
  navigation: 'navigation',
  onboarding: 'onboarding',
  onboardingPage: 'onboardingPage',
  periodSelect: 'periodSelect',
  profile: 'profile',
  session: 'session',
  settingsPage: 'settingsPage',
  signInPage: 'signInPage',
  signUpPage: 'signUpPage',
  transactionDelete: 'transactionDelete',
  transactionForm: 'transactionForm',
  transactionsByCategory: 'transactionsByCategory',
  transactionsByCategoryPage: 'transactionsByCategoryPage',
  transactionsExport: 'transactionsExport',
  transactionsImport: 'transactionsImport',
  transactionsImportPage: 'transactionsImportPage',
  transactionsList: 'transactionsList',
  transactionsPage: 'transactionsPage',
} as const;

export type I18Namespace = ObjectValuesUnion<typeof I18N_NAMESPACE>;
