import type { ComponentProps } from 'react';

import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import type { ByCategoryNodeDto } from '@supertool/core/src/api-contract/types.gen';
import { formatAmount } from '@supertool/core/src/primitives/money/format-amount';

import { CategoryTotalList } from './CategoryTotalList';
import { TestMessages } from './test-support/TestMessages';

vi.mock('@supertool/lib/src/i18n-navigation/navigation', () => ({
  Link: ({ children, ...props }: Pick<ComponentProps<'a'>, 'children' | 'aria-label'>) => (
    <a aria-label={props['aria-label']} href="#test">
      {children}
    </a>
  ),
}));

type MonthlyLimit = NonNullable<ByCategoryNodeDto['monthlyLimit']>;

const LOCALE = 'en';
const ONE_ROW = 1;
const LIMIT_TEXT = /left of|over the limit|Limit set/u;

const formatUah = (amount: string): string => formatAmount(amount, 'UAH', LOCALE);

const buildNode = (over: Partial<ByCategoryNodeDto>): ByCategoryNodeDto => ({
  categoryId: 'food',
  categoryName: 'Food',
  parentId: null,
  type: 'expense',
  total: '3800.00',
  transactionCount: 2,
  monthlyLimit: null,
  ...over,
});

const buildLimit = (comparison: MonthlyLimit['comparison']): MonthlyLimit => ({
  amount: '5000.00',
  currency: 'UAH',
  comparison,
});

const LEFT = buildLimit({ result: 'left', amount: '1200.00' });
const LEFT_TEXT = `${formatUah('1200.00')} left of ${formatUah('5000.00')}`;
const CAFE = buildNode({ categoryId: 'cafe', categoryName: 'Cafe', parentId: 'food' });

const renderList = (categoryList: ByCategoryNodeDto[], currency = 'UAH'): void => {
  render(
    <CategoryTotalList
      categoryList={categoryList}
      currency={currency}
      period="2027-01"
      locale={LOCALE}
    />,
    { wrapper: TestMessages },
  );
};

describe('the monthly limit in CategoryTotalList', () => {
  it.each([
    { title: 'what is left', monthlyLimit: LEFT, text: LEFT_TEXT },
    {
      title: 'that nothing is left',
      monthlyLimit: buildLimit({ result: 'left', amount: '0.00' }),
      text: `${formatUah('0.00')} left of ${formatUah('5000.00')}`,
    },
    {
      title: 'by how much the limit is exceeded',
      monthlyLimit: buildLimit({ result: 'over', amount: '300.00' }),
      text: `${formatUah('300.00')} over the limit of ${formatUah('5000.00')}`,
    },
  ])('says $title', ({ monthlyLimit, text }) => {
    renderList([buildNode({ monthlyLimit })]);

    expect(screen.getByText(LIMIT_TEXT).textContent).toBe(text);
  });

  it('names only the currency of a limit in another currency', () => {
    renderList([buildNode({ monthlyLimit: buildLimit(null) })], 'USD');

    expect(screen.getByText(LIMIT_TEXT).textContent).toBe('Limit set in UAH');
  });

  it('says nothing without a limit', () => {
    renderList([buildNode({}), CAFE]);

    screen.getByText('Food');
    expect(screen.queryByText(LIMIT_TEXT)).toBeNull();
  });

  it('is a part of the name of the button of a category with subcategories', () => {
    renderList([buildNode({ monthlyLimit: LEFT }), CAFE]);

    const { textContent } = screen.getByRole('button', { name: /^Food.*left of/u });
    expect(textContent).toContain(LEFT_TEXT);
  });

  it('stands in the row of a category without subcategories', () => {
    renderList([
      buildNode({ monthlyLimit: LEFT }),
      buildNode({ categoryId: 'pets', categoryName: 'Pets' }),
    ]);

    const row = screen.getByText('Food').closest('[data-slot="accordion-item"]');
    expect(row?.textContent).toContain(LEFT_TEXT);
    expect(screen.getAllByText(LIMIT_TEXT)).toHaveLength(ONE_ROW);
  });

  it('is not shown in the row of a subcategory', () => {
    renderList([buildNode({}), { ...CAFE, monthlyLimit: LEFT }]);

    fireEvent.click(screen.getByRole('button', { name: /^Food/u }));

    screen.getByText('Cafe');
    expect(screen.queryByText(LIMIT_TEXT)).toBeNull();
  });
});
