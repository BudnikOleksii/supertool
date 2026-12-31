import type { LucideIcon } from 'lucide-react';

import {
  ArrowLeftRight,
  BookOpen,
  CalendarDays,
  Import,
  LayoutDashboard,
  LayoutList,
  Repeat,
  Settings,
  Tags,
  Utensils,
} from 'lucide-react';

export const NAV_ICON_MAP = {
  arrows: ArrowLeftRight,
  book: BookOpen,
  calendar: CalendarDays,
  dashboard: LayoutDashboard,
  gear: Settings,
  import: Import,
  list: LayoutList,
  repeat: Repeat,
  tags: Tags,
  utensils: Utensils,
} as const satisfies Record<string, LucideIcon>;

export type NavIconKey = keyof typeof NAV_ICON_MAP;
