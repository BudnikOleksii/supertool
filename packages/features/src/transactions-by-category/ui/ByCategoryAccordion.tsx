import type { FC } from 'react';

import { ChevronRight } from 'lucide-react';
import { getTranslations } from 'next-intl/server';

import { NO_CURRENCY } from '@supertool/config/src/api-limits/currency';
import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import { getTransactionsByCategoryDetailPath } from '@supertool/config/src/routes/routes';
import type { ByCategoryNodeDto } from '@supertool/core/src/api-contract/types.gen';
import type { AnalyticsApi } from '@supertool/core/src/ports/backend-api';
import { formatAmount } from '@supertool/core/src/primitives/money/format-amount';
import { buildCategoryHierarchy } from '@supertool/entities/src/category/model/category-hierarchy';
import { PERIOD_SEARCH_PARAM } from '@supertool/entities/src/period/model/search-params';
import { TRANSACTION_TYPE } from '@supertool/entities/src/transaction/model/transaction-type';
import { Link } from '@supertool/lib/src/i18n-navigation/navigation';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@supertool/ui/src/accordion/Accordion';
import { Card, CardContent } from '@supertool/ui/src/card/Card';
import { Typography } from '@supertool/ui/src/typography/Typography';

import { fetchTransactionsByCategory } from '../api/fetch-transactions-by-category';
import { CategorySummary } from './by-category-accordion/CategorySummary';
import styles from './ByCategoryAccordion.module.scss';

interface Props {
  analyticsApi: AnalyticsApi;
  dateFrom: string;
  dateTo: string;
  period: string;
  locale: string;
}

const EMPTY_LIST_LENGTH = 0;
const CHEVRON_SIZE = 18;

type HierarchyNode = ByCategoryNodeDto & { id: string };

const toHierarchyNode = (node: ByCategoryNodeDto): HierarchyNode => ({
  id: node.categoryId,
  categoryId: node.categoryId,
  categoryName: node.categoryName,
  parentId: node.parentId,
  type: node.type,
  total: node.total,
  transactionCount: node.transactionCount,
});

const buildDetailHref = (
  categoryId: string,
  period: string,
): { pathname: string; query: Record<string, string> } => ({
  pathname: getTransactionsByCategoryDetailPath(categoryId),
  query: { [PERIOD_SEARCH_PARAM]: period },
});

export const ByCategoryAccordion: FC<Props> = async ({
  analyticsApi,
  dateFrom,
  dateTo,
  period,
  locale,
}) => {
  const translate = await getTranslations(I18N_NAMESPACE.transactionsByCategory);

  const result = await fetchTransactionsByCategory(analyticsApi, { dateFrom, dateTo }, locale);

  if (result.status === 'error') {
    return (
      <Card>
        <CardContent className={styles.message}>
          <Typography variant="title-s" tag="h2">
            {translate('error.title')}
          </Typography>
          <Typography variant="body-m">{translate('error.description')}</Typography>
        </CardContent>
      </Card>
    );
  }

  const { categories, currency } = result.byCategory;

  if (currency === NO_CURRENCY || categories.length === EMPTY_LIST_LENGTH) {
    return (
      <Card>
        <CardContent className={styles.message}>
          <Typography variant="title-s" tag="h2">
            {translate(currency === NO_CURRENCY ? 'noCurrency.title' : 'empty.title')}
          </Typography>
          <Typography variant="body-m">
            {translate(currency === NO_CURRENCY ? 'noCurrency.description' : 'empty.description')}
          </Typography>
        </CardContent>
      </Card>
    );
  }

  const { topLevelList, childrenByParentId } = buildCategoryHierarchy(
    categories.map(toHierarchyNode),
  );

  const renderMeta = (node: HierarchyNode) => (
    <span className={styles.meta}>
      <Typography variant="body-s" className={styles.count}>
        {translate('transactionCount', { count: node.transactionCount })}
      </Typography>
      <Typography
        variant="body-m"
        fontWeight="semibold"
        className={styles.total}
        aria-label={translate('categoryTotal')}
      >
        {formatAmount(node.total, currency, locale)}
      </Typography>
    </span>
  );

  return (
    <Accordion type="multiple" className={styles.tree}>
      {topLevelList.map((parent) => {
        const childList = childrenByParentId.get(parent.id) ?? [];
        const hasChildren = childList.length > EMPTY_LIST_LENGTH;
        const isIncome = parent.type === TRANSACTION_TYPE.income;
        const summary = (
          <CategorySummary
            categoryName={parent.categoryName}
            isIncome={isIncome}
            typeLabel={translate(isIncome ? 'typeIncome' : 'typeExpense')}
          >
            {renderMeta(parent)}
          </CategorySummary>
        );

        return (
          <AccordionItem key={parent.id} value={parent.id} className={styles.item}>
            <div className={styles.row}>
              <div className={styles.rowContent}>
                {hasChildren ? (
                  <AccordionTrigger headerTag="div" className={styles.trigger}>
                    {summary}
                  </AccordionTrigger>
                ) : (
                  <div className={styles.plainRow}>{summary}</div>
                )}
              </div>
              <Link
                href={buildDetailHref(parent.id, period)}
                className={styles.detailLink}
                aria-label={translate('viewCategory', { category: parent.categoryName })}
              >
                <ChevronRight size={CHEVRON_SIZE} aria-hidden />
              </Link>
            </div>
            {hasChildren && (
              <AccordionContent>
                <ul className={styles.childList}>
                  {childList.map((child) => (
                    <li key={child.id} className={styles.childRow}>
                      <Link href={buildDetailHref(child.id, period)} className={styles.childLink}>
                        <span className={styles.childName}>{child.categoryName}</span>
                        {renderMeta(child)}
                      </Link>
                    </li>
                  ))}
                </ul>
              </AccordionContent>
            )}
          </AccordionItem>
        );
      })}
    </Accordion>
  );
};
