import type { FC } from 'react';

import { setRequestLocale } from 'next-intl/server';

import { deleteAccount } from '@supertool/app-shell/src/server-actions/delete-account';
import { updateProfile } from '@supertool/app-shell/src/server-actions/profile';
import { SettingsScreen } from '@supertool/surfaces/src/settings/ui/SettingsScreen';

import { resolveOnboardedProfile } from '../../../utils/resolve-onboarded-profile';

interface Props {
  params: Promise<{ locale: string }>;
}

const SettingsPage: FC<Props> = async (props) => {
  const { locale } = await props.params;

  setRequestLocale(locale);

  const profile = await resolveOnboardedProfile(locale);

  return (
    <SettingsScreen
      profile={profile}
      updateProfileAction={updateProfile}
      deleteAccountAction={deleteAccount}
    />
  );
};

export default SettingsPage;
