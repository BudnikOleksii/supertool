import type { FC } from 'react';

import { setRequestLocale } from 'next-intl/server';

import { getServerPorts } from '@supertool/app-shell/src/composition/get-server-ports';
import { requireOnboardedProfile } from '@supertool/app-shell/src/guards/require-onboarded-profile';
import { deleteAccount } from '@supertool/app-shell/src/server-actions/delete-account';
import { updateProfile } from '@supertool/app-shell/src/server-actions/profile';
import { SettingsScreen } from '@supertool/surfaces/src/settings/ui/SettingsScreen';

interface Props {
  params: Promise<{ locale: string }>;
}

const SettingsPage: FC<Props> = async (props) => {
  const { locale } = await props.params;

  setRequestLocale(locale);

  const { backendApi } = await getServerPorts();
  const profile = await requireOnboardedProfile({ backendApi, locale });

  return (
    <SettingsScreen
      profile={profile}
      updateProfileAction={updateProfile}
      deleteAccountAction={deleteAccount}
    />
  );
};

export default SettingsPage;
