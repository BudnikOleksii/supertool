import type { FC, PropsWithChildren, ReactNode } from 'react';

import type { Profile } from '@supertool/entities/src/session/model/profile';
import type { NavItem } from '@supertool/widgets/src/app-frame/ui/nav-item';

import { AppShellSection } from './AppShellSection';

interface Props extends PropsWithChildren {
  profile: Profile | null;
  navItemList: NavItem[];
  landingFooter: ReactNode;
}

const getUserName = (profile: Profile | null): string | undefined =>
  profile?.onboardingCompleted ? profile.name : undefined;

export const AppFrame: FC<Props> = ({ profile, navItemList, landingFooter, children }) => (
  <AppShellSection
    isSignedIn={profile !== null}
    userName={getUserName(profile)}
    navItemList={navItemList}
    landingFooter={profile === null ? landingFooter : undefined}
  >
    {children}
  </AppShellSection>
);
