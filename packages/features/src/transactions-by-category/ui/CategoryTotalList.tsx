import type { FC } from 'react';

import { ChevronRight } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import { getTransactionsByCategoryDetailPath } from '@supertool/config/src/routes/routes';
import type { ByCategoryNodeDto } from '@supertool/core/src/api-contract/types.gen';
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
import { Typography } from '@supertool/ui/src/typography/Typography';

import { CategorySummary } from './category-total-list/CategorySummary';
import { MonthlyLimitText } from './category-total-list/MonthlyLimitText';
import styles from './CategoryTotalList.module.scss';

interface Props {
  categoryList: ByCategoryNodeDto[];
  currency: string;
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
  monthlyLimit: node.monthlyLimit,
});

const buildDetailHref = (
  categoryId: string,
  period: string,
): { pathname: string; query: Record<string, string> } => ({
  pathname: getTransactionsByCategoryDetailPath(categoryId),
  query: { [PERIOD_SEARCH_PARAM]: period },
});

export const CategoryTotalList: FC<Props> = ({ categoryList, currency, period, locale }) => {
  const translate = useTranslations(I18N_NAMESPACE.transactionsByCategory);

  const { topLevelList, childrenByParentId } = buildCategoryHierarchy(
    categoryList.map(toHierarchyNode),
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
            {parent.monthlyLimit !== null && (
              <MonthlyLimitText monthlyLimit={parent.monthlyLimit} locale={locale} />
            )}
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
