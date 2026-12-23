import type { FC } from 'react';

import { getTranslations, setRequestLocale } from 'next-intl/server';

import { deleteAccount } from '@supertool/app-shell/src/server-actions/delete-account';
import { updateProfile } from '@supertool/app-shell/src/server-actions/profile';
import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import { SessionExpiredMessage } from '@supertool/entities/src/session/ui/SessionExpiredMessage';
import { DeleteAccountSection } from '@supertool/features/src/delete-account/ui/DeleteAccountSection';
import { ProfileForm } from '@supertool/features/src/profile/ui/ProfileForm';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@supertool/ui/src/card/Card';
import { cn } from '@supertool/ui/src/lib/utils';
import { ChangePasswordForm } from '@supertool/widgets/src/components/change-password-form/ChangePasswordForm';

import { resolveOnboardedProfile } from '../../../utils/resolve-onboarded-profile';
import styles from './page.module.scss';

interface Props {
  params: Promise<{ locale: string }>;
}

const sessionExpiredMessage = <SessionExpiredMessage />;

const SettingsPage: FC<Props> = async (props) => {
  const { locale } = await props.params;

  setRequestLocale(locale);

  const profile = await resolveOnboardedProfile(locale);

  const translate = await getTranslations(I18N_NAMESPACE.settingsPage);

  return (
    <div className={styles.container}>
      <Card className={styles.card}>
        <CardHeader>
          <CardTitle>{translate('title')}</CardTitle>
          <CardDescription>{translate('description')}</CardDescription>
        </CardHeader>
        <CardContent>
          <ProfileForm profile={profile} updateAction={updateProfile} />
        </CardContent>
      </Card>
      <Card className={styles.card}>
        <CardHeader>
          <CardTitle>{translate('changePasswordTitle')}</CardTitle>
          <CardDescription>{translate('changePasswordDescription')}</CardDescription>
        </CardHeader>
        <CardContent>
          <ChangePasswordForm sessionExpiredMessage={sessionExpiredMessage} />
        </CardContent>
      </Card>
      <Card className={cn(styles.card, styles.dangerCard)}>
        <CardHeader>
          <CardTitle>{translate('dangerZoneTitle')}</CardTitle>
          <CardDescription>{translate('dangerZoneDescription')}</CardDescription>
        </CardHeader>
        <CardContent>
          <DeleteAccountSection email={profile.email} deleteAction={deleteAccount} />
        </CardContent>
      </Card>
    </div>
  );
};

export default SettingsPage;
