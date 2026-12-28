'use client';

import type { FC } from 'react';

import { useTranslations } from 'next-intl';

import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import { Button } from '@supertool/ui/src/button/Button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@supertool/ui/src/card/Card';

import styles from './ErrorScreen.module.scss';

interface Props {
  onRetry: () => void;
}

export const ErrorScreen: FC<Props> = ({ onRetry }) => {
  const translate = useTranslations(I18N_NAMESPACE.errorSurface);

  return (
    <div className={styles.container}>
      <Card className={styles.card} role="alert">
        <CardHeader>
          <CardTitle tag="h1">{translate('title')}</CardTitle>
          <CardDescription>{translate('description')}</CardDescription>
        </CardHeader>
        <CardContent>
          <Button onClick={onRetry}>{translate('retry')}</Button>
        </CardContent>
      </Card>
    </div>
  );
};
