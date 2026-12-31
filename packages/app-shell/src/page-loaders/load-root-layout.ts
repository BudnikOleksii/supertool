import 'server-only';
import type { ToolId } from '@supertool/config/src/tools-registry/tools';
import { TOOL_ID } from '@supertool/config/src/tools-registry/tools';
import type { EnvConfig } from '@supertool/core/src/ports/env-config';
import { fetchProfile } from '@supertool/entities/src/session/api/fetch-profile';
import type { Profile } from '@supertool/entities/src/session/model/profile';

import { getServerPorts } from '../composition/get-server-ports';

export type ToolUrlMap = Record<ToolId, string>;

export interface RootLayoutData {
  profile: Profile | null;
  toolUrlMap: ToolUrlMap;
}

const getToolUrlMap = ({ moneyTrackerUrl, healthAndFoodUrl }: EnvConfig): ToolUrlMap => ({
  [TOOL_ID.MoneyTracker]: moneyTrackerUrl,
  [TOOL_ID.HealthAndFood]: healthAndFoodUrl,
});

export const loadRootLayout = async (): Promise<RootLayoutData> => {
  const { backendApi, env } = await getServerPorts();
  const profile = await fetchProfile(backendApi.users);

  return { profile, toolUrlMap: getToolUrlMap(env) };
};
