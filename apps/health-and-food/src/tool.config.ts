import type { ToolConfig } from '@supertool/app-shell/src/frame/tool-config';
import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import { ROUTES } from '@supertool/config/src/routes/routes';
import { TOOL_ID } from '@supertool/config/src/tools-registry/tools';

export const TOOL_CONFIG: ToolConfig = {
  id: TOOL_ID.HealthAndFood,
  nameKey: `${I18N_NAMESPACE.appFrame}.tools.healthAndFood`,
  navItemList: [
    { href: ROUTES.diary, labelKey: 'diary', icon: 'book' },
    { href: ROUTES.week, labelKey: 'week', icon: 'calendar' },
    { href: ROUTES.dishes, labelKey: 'dishes', icon: 'utensils' },
    { href: ROUTES.recipes, labelKey: 'recipes', icon: 'chef' },
    { href: ROUTES.settings, labelKey: 'settings', icon: 'gear' },
  ],
  hasOnboarding: false,
};
