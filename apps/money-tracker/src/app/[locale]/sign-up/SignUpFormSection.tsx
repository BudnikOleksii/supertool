'use client';

import type { FC } from 'react';

import { ROUTES } from '@supertool/config/src/routes/routes';
import { SignUpForm } from '@supertool/features/src/auth/ui/SignUpForm';
import { useRouter } from '@supertool/lib/src/i18n-navigation/navigation';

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
