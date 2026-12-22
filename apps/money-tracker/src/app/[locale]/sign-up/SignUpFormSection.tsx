'use client';

import type { FC } from 'react';

import { ROUTES } from '@supertool/config/src/routes/routes';
import { useRouter } from '@supertool/next-shared/src/i18n/navigation/navigation';
import { SignUpForm } from '@supertool/widgets/src/components/sign-up-form/SignUpForm';

interface Props {
  submitLabel: string;
}

export const SignUpFormSection: FC<Props> = ({ submitLabel }) => {
  const router = useRouter();

  const handleSuccess = () => {
    router.replace(ROUTES.onboarding);
    router.refresh();
  };

  return <SignUpForm submitLabel={submitLabel} onSuccess={handleSuccess} />;
};
