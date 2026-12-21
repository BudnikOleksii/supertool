import { LAYER, SEGMENT, UNIT, checkIsSegment } from '../support/frontend-location.mjs';
import { prepareModuleAllowListRule } from '../support/module-allow-list.mjs';
import { checkIsModuleOf } from '../support/visitor.mjs';

export const RULE_ID = 'adapter-boundaries/ui-vendors';

const ALL_LAYER_LIST = Object.values(LAYER);

const prepareModuleMatcher = (packageNameList) => (source) =>
  packageNameList.some((packageName) => checkIsModuleOf(source, packageName));

const checkIsUiKit = (location) => location.unit === UNIT.UI_KIT;

const checkIsAnyUiSegment = (location) => checkIsSegment(location, ALL_LAYER_LIST, SEGMENT.UI);

export const UI_VENDOR_MODULE_RULE_LIST = [
  {
    match: prepareModuleMatcher(['@base-ui', '@base-ui-components', '@radix-ui', 'sonner']),
    allowed: checkIsUiKit,
    where: '@supertool/ui (T-14, T-50); use its components',
  },
  {
    match: prepareModuleMatcher(['recharts']),
    allowed: (location) => checkIsSegment(location, [LAYER.FEATURES], SEGMENT.UI),
    where: 'the ui segment of a feature (features/*/ui, T-50)',
  },
  {
    match: prepareModuleMatcher(['next-themes']),
    allowed: (location) =>
      location.unit === UNIT.APP_SHELL || checkIsSegment(location, [LAYER.WIDGETS], SEGMENT.UI),
    where: 'app-shell (the provider) and widgets/*/ui (the switchers, T-50)',
  },
  {
    match: prepareModuleMatcher(['react-hook-form', '@hookform']),
    allowed: checkIsAnyUiSegment,
    where: 'the ui segment of a slice (T-50); schemas live in model, the form wiring in ui',
  },
  {
    match: prepareModuleMatcher(['lucide-react']),
    allowed: (location) => checkIsUiKit(location) || checkIsAnyUiSegment(location),
    where: 'the ui segment of a slice and @supertool/ui (T-50)',
  },
];

export const uiVendors = prepareModuleAllowListRule({
  description: 'Holds the UI libraries to their allow-lists (T-50).',
  moduleRuleList: UI_VENDOR_MODULE_RULE_LIST,
});
