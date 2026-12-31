'use client';

import type { FC } from 'react';

import { SignUpForm } from '@supertool/features/src/auth/ui/SignUpForm';
import { useRouter } from '@supertool/lib/src/i18n-navigation/navigation';

interface Props {
  submitLabel: string;
  successPath: string;
}

export const SignUpFormSection: FC<Props> = ({ submitLabel, successPath }) => {
  const router = useRouter();

  const handleSuccess = () => {
    router.replace(successPath);
    router.refresh();
  };

  return <SignUpForm submitLabel={submitLabel} onSuccess={handleSuccess} />;
};
