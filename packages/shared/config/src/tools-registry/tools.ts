import type { ObjectValuesUnion } from '@supertool/core/src/primitives/utility-types/object-values-union';

export const TOOL_ID = {
  MoneyTracker: 'money-tracker',
  HealthAndFood: 'health-and-food',
} as const;

export type ToolId = ObjectValuesUnion<typeof TOOL_ID>;

export interface ToolRegistryEntry {
  id: ToolId;
  nameKey: string;
}

export const TOOL_LIST: ToolRegistryEntry[] = [
  { id: TOOL_ID.MoneyTracker, nameKey: 'appFrame.tools.moneyTracker' },
  { id: TOOL_ID.HealthAndFood, nameKey: 'appFrame.tools.healthAndFood' },
];
