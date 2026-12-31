import type { FC } from 'react';

import { useTranslations } from 'next-intl';

import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import type { UserResponseDto } from '@supertool/core/src/api-contract/types.gen';
import { ChangePasswordForm } from '@supertool/features/src/auth/ui/ChangePasswordForm';
import type { DeleteAccountAction } from '@supertool/features/src/delete-account/api/create-delete-account-action';
import { DeleteAccountSection } from '@supertool/features/src/delete-account/ui/DeleteAccountSection';
import type { UpdateProfileAction } from '@supertool/features/src/profile/api/create-update-profile-action';
import { ProfileForm } from '@supertool/features/src/profile/ui/ProfileForm';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@supertool/ui/src/card/Card';
import { cn } from '@supertool/ui/src/lib/utils';

import styles from './SettingsScreen.module.scss';

interface Props {
  profile: UserResponseDto;
  hasCurrency: boolean;
  updateProfileAction: UpdateProfileAction;
  deleteAccountAction: DeleteAccountAction;
}

export const SettingsScreen: FC<Props> = ({
  profile,
  hasCurrency,
  updateProfileAction,
  deleteAccountAction,
}) => {
  const translate = useTranslations(I18N_NAMESPACE.settingsSurface);

  return (
    <div className={styles.container}>
      <Card className={styles.card}>
        <CardHeader>
          <CardTitle tag="h1">{translate('title')}</CardTitle>
          <CardDescription>
            {translate(hasCurrency ? 'description' : 'descriptionWithoutCurrency')}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ProfileForm
            profile={profile}
            hasCurrency={hasCurrency}
            updateAction={updateProfileAction}
          />
        </CardContent>
      </Card>
      <Card className={styles.card}>
        <CardHeader>
          <CardTitle>{translate('changePasswordTitle')}</CardTitle>
          <CardDescription>{translate('changePasswordDescription')}</CardDescription>
        </CardHeader>
        <CardContent>
          <ChangePasswordForm />
        </CardContent>
      </Card>
      <Card className={cn(styles.card, styles.dangerCard)}>
        <CardHeader>
          <CardTitle>{translate('dangerZoneTitle')}</CardTitle>
          <CardDescription>{translate('dangerZoneDescription')}</CardDescription>
        </CardHeader>
        <CardContent>
          <DeleteAccountSection email={profile.email} deleteAction={deleteAccountAction} />
        </CardContent>
      </Card>
    </div>
  );
};
