import type { ToolConfig } from '@supertool/app-shell/src/frame/tool-config';
import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import { ROUTES } from '@supertool/config/src/routes/routes';

export const TOOL_CONFIG: ToolConfig = {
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
          disabled: true,
        },
        { href: ROUTES.transactionsImport, labelKey: 'transactionsImport', icon: 'import' },
      ],
    },
    { href: ROUTES.categories, labelKey: 'categories', icon: 'tags' },
    { href: ROUTES.settings, labelKey: 'settings', icon: 'gear' },
  ],
};
