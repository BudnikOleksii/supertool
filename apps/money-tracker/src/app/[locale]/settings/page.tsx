import type { FC } from 'react';

import { setRequestLocale } from 'next-intl/server';

import { getServerPorts } from '@supertool/app-shell/src/composition/get-server-ports';
import { preparePageMetadata } from '@supertool/app-shell/src/document/prepare-page-metadata';
import { requireOnboardedProfile } from '@supertool/app-shell/src/guards/require-onboarded-profile';
import { deleteAccount } from '@supertool/app-shell/src/server-actions/delete-account';
import { updateProfile } from '@supertool/app-shell/src/server-actions/profile';
import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import { SettingsScreen } from '@supertool/surfaces/src/settings/ui/SettingsScreen';

interface Props {
  params: Promise<{ locale: string }>;
}

export const generateMetadata = preparePageMetadata(`${I18N_NAMESPACE.settingsSurface}.title`);

const SettingsPage: FC<Props> = async (props) => {
  const { locale } = await props.params;

  setRequestLocale(locale);

  const { backendApi } = await getServerPorts();
  const profile = await requireOnboardedProfile({ backendApi, locale });

  return (
    <SettingsScreen
      profile={profile}
      hasCurrency
      updateProfileAction={updateProfile}
      deleteAccountAction={deleteAccount}
    />
  );
};

export default SettingsPage;
