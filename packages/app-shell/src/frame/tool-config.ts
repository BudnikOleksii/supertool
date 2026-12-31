import type { ToolId } from '@supertool/config/src/tools-registry/tools';
import type { NavItem } from '@supertool/widgets/src/app-frame/ui/nav-item';

export interface ToolConfig {
  id: ToolId;
  nameKey: string;
  navItemList: NavItem[];
  hasOnboarding: boolean;
  hasSettings: boolean;
}
