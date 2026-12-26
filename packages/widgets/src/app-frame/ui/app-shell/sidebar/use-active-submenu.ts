import { useState } from 'react';

import type { NavItem } from '../../nav-item';

import { checkHasActiveChild } from '../../../model/active-route';

interface ActiveSubmenu {
  openHrefList: string[];
  onToggleSubmenu: (href: string) => void;
}

const getActiveParentHrefList = (
  navItemList: NavItem[],
  activeHref: string | undefined,
): string[] =>
  navItemList.filter((item) => checkHasActiveChild(item, activeHref)).map((item) => item.href);

export const useActiveSubmenu = (
  navItemList: NavItem[],
  activeHref: string | undefined,
): ActiveSubmenu => {
  const [openHrefList, setOpenHrefList] = useState(() =>
    getActiveParentHrefList(navItemList, activeHref),
  );
  const [followedHref, setFollowedHref] = useState(activeHref);

  if (followedHref !== activeHref) {
    setFollowedHref(activeHref);
    setOpenHrefList((previous) => [
      ...new Set([...previous, ...getActiveParentHrefList(navItemList, activeHref)]),
    ]);
  }

  const onToggleSubmenu = (href: string) => {
    setOpenHrefList((previous) =>
      previous.includes(href) ? previous.filter((item) => item !== href) : [...previous, href],
    );
  };

  return { openHrefList, onToggleSubmenu };
};
