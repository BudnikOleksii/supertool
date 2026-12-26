import { useState } from 'react';

import type { NavItem } from '../../nav-item';

import { checkHasActiveChild } from '../../../model/active-route';

interface ActiveSubmenu {
  openHrefList: string[];
  onToggleSubmenu: (href: string) => void;
}

const getActiveParentHrefList = (navItems: NavItem[], activeHref: string | undefined): string[] =>
  navItems.filter((item) => checkHasActiveChild(item, activeHref)).map((item) => item.href);

export const useActiveSubmenu = (
  navItems: NavItem[],
  activeHref: string | undefined,
): ActiveSubmenu => {
  const [openHrefList, setOpenHrefList] = useState(() =>
    getActiveParentHrefList(navItems, activeHref),
  );
  const [followedHref, setFollowedHref] = useState(activeHref);

  if (followedHref !== activeHref) {
    setFollowedHref(activeHref);
    setOpenHrefList((previous) => [
      ...new Set([...previous, ...getActiveParentHrefList(navItems, activeHref)]),
    ]);
  }

  const onToggleSubmenu = (href: string) => {
    setOpenHrefList((previous) =>
      previous.includes(href) ? previous.filter((item) => item !== href) : [...previous, href],
    );
  };

  return { openHrefList, onToggleSubmenu };
};
