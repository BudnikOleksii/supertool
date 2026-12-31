import type { FC, PropsWithChildren, ReactNode } from 'react';

import { TOOL_LIST } from '@supertool/config/src/tools-registry/tools';
import type { Profile } from '@supertool/entities/src/session/model/profile';

import type { ToolUrlMap } from '../page-loaders/load-root-layout';
import type { ToolConfig } from './tool-config';

import { AppShellSection } from './AppShellSection';

interface Props extends PropsWithChildren {
  tool: ToolConfig;
  toolUrlMap: ToolUrlMap;
  profile: Profile | null;
  landingFooter?: ReactNode;
}

const getUserName = (profile: Profile | null, { hasOnboarding }: ToolConfig): string | undefined =>
  hasOnboarding && !profile?.onboardingCompleted ? undefined : profile?.name;

export const AppFrame: FC<Props> = ({ tool, toolUrlMap, profile, landingFooter, children }) => (
  <AppShellSection
    tools={TOOL_LIST.map(({ id, nameKey }) => ({
      id,
      nameKey,
      url: toolUrlMap[id],
      isCurrent: id === tool.id,
    }))}
    isSignedIn={profile !== null}
    userName={getUserName(profile, tool)}
    navItemList={tool.navItemList}
    hasSettings={tool.hasSettings}
    landingFooter={profile === null ? landingFooter : undefined}
  >
    {children}
  </AppShellSection>
);
