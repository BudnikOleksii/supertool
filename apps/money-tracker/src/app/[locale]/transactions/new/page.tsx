import type { FC } from 'react';

import { getTranslations, setRequestLocale } from 'next-intl/server';

import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import { COPY_FROM_SEARCH_PARAM, ROUTES } from '@supertool/config/src/routes/routes';
import { Link } from '@supertool/next-shared/src/i18n/navigation/navigation';
import { Button } from '@supertool/ui/src/button/Button';
import { Card, CardContent, CardHeader, CardTitle } from '@supertool/ui/src/card/Card';
import { Typography } from '@supertool/ui/src/typography/Typography';

import { fetchCategoryList } from '../../../../actions/fetch-category-list';
import { fetchTransaction } from '../../../../actions/fetch-transaction';
import { resolveOnboardedProfile } from '../../../../utils/resolve-onboarded-profile';
import { TransactionForm } from '../components/transaction-form/TransactionForm';
import styles from './page.module.scss';

interface Props {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

const EMPTY_CATEGORY_COUNT = 0;

const NewTransactionPage: FC<Props> = async (props) => {
  const [{ locale }, searchParams] = await Promise.all([props.params, props.searchParams]);

  setRequestLocale(locale);

  const profile = await resolveOnboardedProfile(locale);

  const copyFromValue = searchParams[COPY_FROM_SEARCH_PARAM];
  const copyFromId =
    typeof copyFromValue === 'string' && copyFromValue.trim() !== '' ? copyFromValue : null;
  const [translate, categoryList, copyFrom] = await Promise.all([
    getTranslations(I18N_NAMESPACE.transactionForm),
    fetchCategoryList(),
    copyFromId === null ? Promise.resolve(null) : fetchTransaction(copyFromId),
  ]);

  return (
    <div className={styles.container}>
      <Card className={styles.card}>
        <CardHeader>
          <CardTitle>{translate('title')}</CardTitle>
        </CardHeader>
        <CardContent>
          {categoryList.length === EMPTY_CATEGORY_COUNT ? (
            <div className={styles.emptyState}>
              <Typography variant="body-m">{translate('emptyCategoriesNote')}</Typography>
              <Button component={Link} href={ROUTES.categoriesNew}>
                {translate('emptyCategoriesLink')}
              </Button>
            </div>
          ) : (
            <TransactionForm
              categoryList={categoryList}
              defaultCurrency={profile.defaultCurrency ?? null}
              copyFrom={copyFrom ?? undefined}
            />
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default NewTransactionPage;
