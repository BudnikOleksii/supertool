import { describe, expect, it } from 'vitest';

import { getFrontendLocation } from '../support/frontend-location.mjs';
import { getModuleProblem } from '../support/module-allow-list.mjs';
import { UI_VENDOR_MODULE_RULE_LIST } from './ui-vendors.mjs';

const checkIsAllowed = (file, source) =>
  getModuleProblem({
    source,
    location: getFrontendLocation(file),
    moduleRuleList: UI_VENDOR_MODULE_RULE_LIST,
  }) === undefined;

const UI_KIT_FILE = 'packages/ui/src/components/atoms/avatar/Avatar.tsx';
const FEATURE_UI_FILE = 'packages/features/src/analytics/ui/Chart.tsx';
const FEATURE_MODEL_FILE = 'packages/features/src/analytics/model/schema.ts';
const WIDGET_UI_FILE = 'packages/widgets/src/app-frame/ui/ThemeSwitch.tsx';
const ENTITY_UI_FILE = 'packages/entities/src/category/ui/CategoryIcon.tsx';
const APP_SHELL_FILE = 'packages/app-shell/src/providers/ThemeProvider.tsx';

describe('UI_VENDOR_MODULE_RULE_LIST', () => {
  it('keeps Base UI, Radix and sonner in @supertool/ui, before and after DEP-09d', () => {
    ['@base-ui/react/dialog', '@radix-ui/react-dialog', 'sonner'].forEach((source) => {
      expect(checkIsAllowed(UI_KIT_FILE, source)).toBe(true);
      expect(checkIsAllowed('packages/shared/ui/src/Dialog.tsx', source)).toBe(true);
      expect(checkIsAllowed(FEATURE_UI_FILE, source)).toBe(false);
    });
  });

  it('keeps recharts in features/*/ui', () => {
    expect(checkIsAllowed(FEATURE_UI_FILE, 'recharts')).toBe(true);
    expect(checkIsAllowed(ENTITY_UI_FILE, 'recharts')).toBe(false);
    expect(checkIsAllowed('packages/surfaces/src/dashboard/ui/Screen.tsx', 'recharts')).toBe(false);
  });

  it('keeps next-themes in app-shell and widgets/*/ui', () => {
    expect(checkIsAllowed(APP_SHELL_FILE, 'next-themes')).toBe(true);
    expect(checkIsAllowed(WIDGET_UI_FILE, 'next-themes')).toBe(true);
    expect(checkIsAllowed(FEATURE_UI_FILE, 'next-themes')).toBe(false);
  });

  it('keeps react-hook-form and its resolvers in ui segments', () => {
    expect(checkIsAllowed(FEATURE_UI_FILE, 'react-hook-form')).toBe(true);
    expect(checkIsAllowed(ENTITY_UI_FILE, '@hookform/resolvers/zod')).toBe(true);
    expect(checkIsAllowed(FEATURE_MODEL_FILE, 'react-hook-form')).toBe(false);
    expect(checkIsAllowed(UI_KIT_FILE, 'react-hook-form')).toBe(false);
  });

  it('keeps lucide-react in ui segments and @supertool/ui', () => {
    expect(checkIsAllowed(UI_KIT_FILE, 'lucide-react')).toBe(true);
    expect(checkIsAllowed(WIDGET_UI_FILE, 'lucide-react')).toBe(true);
    expect(checkIsAllowed(FEATURE_MODEL_FILE, 'lucide-react')).toBe(false);
    expect(checkIsAllowed(APP_SHELL_FILE, 'lucide-react')).toBe(false);
  });
});
