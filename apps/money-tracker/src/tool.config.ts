import type { ToolConfig } from '@supertool/app-shell/src/frame/tool-config';
import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import { ROUTES } from '@supertool/config/src/routes/routes';
import { TOOL_ID } from '@supertool/config/src/tools-registry/tools';

export const TOOL_CONFIG: ToolConfig = {
  id: TOOL_ID.MoneyTracker,
  nameKey: `${I18N_NAMESPACE.appFrame}.tools.moneyTracker`,
  navItemList: [
    { href: ROUTES.dashboard, labelKey: 'dashboard', icon: 'dashboard' },
    {
      href: ROUTES.transactions,
      labelKey: 'transactions',
      icon: 'arrows',
      children: [
        { href: ROUTES.transactions, labelKey: 'transactionsByDate', icon: 'calendar' },
        {
          href: ROUTES.transactionsByCategory,
          labelKey: 'transactionsByCategory',
          icon: 'list',
        },
        {
          href: ROUTES.transactionsRecurring,
          labelKey: 'recurringTransactions',
          icon: 'repeat',
        },
        { href: ROUTES.transactionsImport, labelKey: 'transactionsImport', icon: 'import' },
      ],
    },
    { href: ROUTES.categories, labelKey: 'categories', icon: 'tags' },
    { href: ROUTES.settings, labelKey: 'settings', icon: 'gear' },
  ],
  hasOnboarding: true,
  hasSettings: true,
};
