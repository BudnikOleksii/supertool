interface RouteItem {
  href: string;
  children?: RouteItem[];
  disabled?: boolean;
}

const getLeafItemList = (itemList: RouteItem[]): RouteItem[] =>
  itemList.flatMap((item) => item.children ?? [item]);

export const getActiveHref = (pathname: string, itemList: RouteItem[]): string | undefined =>
  getLeafItemList(itemList)
    .filter((item) => !item.disabled)
    .filter((item) => pathname === item.href || pathname.startsWith(`${item.href}/`))
    .reduce<RouteItem | undefined>(
      (longest, item) =>
        longest === undefined || item.href.length > longest.href.length ? item : longest,
      undefined,
    )?.href;

export const checkHasActiveChild = (item: RouteItem, activeHref: string | undefined): boolean =>
  activeHref !== undefined && (item.children ?? []).some((child) => child.href === activeHref);
