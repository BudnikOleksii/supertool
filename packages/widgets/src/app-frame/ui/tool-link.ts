import type { ToolRegistryEntry } from '@supertool/config/src/tools-registry/tools';

export interface ToolLink extends ToolRegistryEntry {
  url: string;
  isCurrent: boolean;
}
