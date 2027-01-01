'use client';

import type { FC } from 'react';

import { useTranslations } from 'next-intl';

import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import { getRecipePath } from '@supertool/config/src/routes/routes';
import { Link } from '@supertool/lib/src/i18n-navigation/navigation';
import { Typography } from '@supertool/ui/src/typography/Typography';

import styles from './RecipeOrigin.module.scss';

interface Props {
  name: string;
  recipeId: string;
}

export const RecipeOrigin: FC<Props> = ({ name, recipeId }) => {
  const translate = useTranslations(`${I18N_NAMESPACE.dishesManage}.recipe`);

  return (
    <>
      <Link
        href={getRecipePath(recipeId)}
        aria-label={translate('open', { name })}
        className={styles.link}
      >
        <Typography variant="body-s" tag="span">
          {translate('link')}
        </Typography>
      </Link>
      <Typography variant="body-s" className={styles.hint}>
        {translate('deleteHint')}
      </Typography>
    </>
  );
};
