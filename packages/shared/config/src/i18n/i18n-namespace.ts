import type { ObjectValuesUnion } from '@supertool/core/src/primitives/utility-types/object-values-union';

export const I18N_NAMESPACE = {
  analytics: 'analytics',
  appFrame: 'appFrame',
  auth: 'auth',
  authSurface: 'authSurface',
  bulkDelete: 'bulkDelete',
  categoriesManage: 'categoriesManage',
  categoriesSurface: 'categoriesSurface',
  category: 'category',
  dashboardSurface: 'dashboardSurface',
  deleteAccount: 'deleteAccount',
  landingSurface: 'landingSurface',
  onboarding: 'onboarding',
  onboardingSurface: 'onboardingSurface',
  periodSelect: 'periodSelect',
  profile: 'profile',
  session: 'session',
  settingsSurface: 'settingsSurface',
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
