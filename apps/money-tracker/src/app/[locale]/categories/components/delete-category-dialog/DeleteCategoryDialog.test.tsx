import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import type { CategoryResponseDto } from '@supertool/core/src/api-contract/types.gen';

import { DeleteCategoryDialog } from './DeleteCategoryDialog';

const { deleteCategory } = vi.hoisted(() => ({ deleteCategory: vi.fn() }));

vi.mock('@supertool/entities/src/session/ui/SessionExpiredMessage', () => ({
  SessionExpiredMessage: () => 'session expired',
}));

vi.mock('../../../../../actions/delete-category', () => ({ deleteCategory }));

vi.mock('next-intl', () => ({
  useTranslations: () =>
    Object.assign(
      (key: string, values?: { name: string }) =>
        values === undefined ? key : `${key} ${values.name}`,
      { has: () => true },
    ),
}));

const buildCategory = (over: Partial<CategoryResponseDto>): CategoryResponseDto => ({
  id: 'id',
  name: 'Name',
  type: 'expense',
  parentId: null,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  ...over,
});

const PARENT = buildCategory({ id: 'p1', name: 'Bills', parentId: null });
const CHILD = buildCategory({ id: 'c1', name: 'Water', parentId: 'p1' });
const LEAF = buildCategory({ id: 'l1', name: 'Coffee', parentId: null });

const OTHER_PARENT = buildCategory({ id: 'p2', name: 'Travel', parentId: null });
const OTHER_CHILD = buildCategory({ id: 'c2', name: 'Hotels', parentId: 'p2' });
const CATEGORY_LIST = [PARENT, CHILD, LEAF, OTHER_PARENT, OTHER_CHILD];
const TRANSACTION_TARGET_INDEX = 0;
const CHILDREN_TARGET_INDEX = 1;
const TARGET_PLACEHOLDER = 'delete.reassignTransactionsPlaceholder';

interface DialogProps {
  category: CategoryResponseDto | null;
  categoryList?: CategoryResponseDto[];
}

const renderDialog = (initialProps: DialogProps) => {
  const onClose = vi.fn();
  const buildDialog = ({ category, categoryList = CATEGORY_LIST }: DialogProps) => (
    <DeleteCategoryDialog category={category} categoryList={categoryList} onClose={onClose} />
  );
  const { rerender } = render(buildDialog(initialProps));

  return {
    onClose,
    showDialog: (props: DialogProps) => {
      rerender(buildDialog(props));
    },
  };
};

const clickConfirm = () => {
  fireEvent.click(screen.getByRole('button', { name: 'delete.confirm' }));
};

const chooseTarget = (fieldIndex: number, optionName: string) => {
  const trigger = screen.getAllByRole('combobox')[fieldIndex];

  if (trigger === undefined) {
    throw new Error(`No target field at index ${fieldIndex}`);
  }

  fireEvent.click(trigger);
  fireEvent.click(screen.getByRole('option', { name: optionName }));
};

const confirmWithBothTargets = (transactionTargetName: string, childrenTargetName: string) => {
  clickConfirm();
  chooseTarget(TRANSACTION_TARGET_INDEX, transactionTargetName);
  chooseTarget(CHILDREN_TARGET_INDEX, childrenTargetName);
  clickConfirm();
};

const getTargetTextList = () =>
  screen
    .getAllByRole('combobox')
    .map((trigger) => trigger.querySelector('span')?.textContent ?? '');

const closeDialog = async (showDialog: (props: DialogProps) => void) => {
  showDialog({ category: null });
  await waitFor(() => {
    expect(screen.queryByText('delete.title')).toBeNull();
  });
};

const holdPopupMounted = () => {
  Object.defineProperty(globalThis.HTMLElement.prototype, 'getAnimations', {
    configurable: true,
    value: () => [{ finished: Promise.race([]) }],
  });
};

const expectConfirmMode = (categoryName: string) => {
  screen.getByText(`delete.description ${categoryName}`);
  expect(screen.queryByText('delete.reassignTransactionsLabel')).toBeNull();
  expect(screen.queryByText('delete.reassignChildrenLabel')).toBeNull();
  expect(screen.queryByText('reassignChildrenRequired')).toBeNull();
};

const expectFreshDialog = (categoryName: string) => {
  expectConfirmMode(categoryName);
  clickConfirm();
  expect(getTargetTextList()).toEqual([TARGET_PLACEHOLDER, TARGET_PLACEHOLDER]);
};

describe('DeleteCategoryDialog', () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it('switches to the reassignment variant when the category has children', () => {
    render(
      <DeleteCategoryDialog category={PARENT} categoryList={[PARENT, CHILD]} onClose={vi.fn()} />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'delete.confirm' }));

    screen.getByText('delete.reassignTransactionsLabel');
    screen.getByText('delete.reassignChildrenLabel');
    expect(deleteCategory).not.toHaveBeenCalled();
  });

  it('deletes directly when the category has no children', async () => {
    deleteCategory.mockResolvedValue({ status: 'success' });
    render(<DeleteCategoryDialog category={LEAF} categoryList={[LEAF]} onClose={vi.fn()} />);

    fireEvent.click(screen.getByRole('button', { name: 'delete.confirm' }));

    await waitFor(() => {
      expect(deleteCategory).toHaveBeenCalledWith('l1', {});
    });
  });

  it('blocks deletion until a subcategory target is chosen instead of defaulting to top level', async () => {
    render(
      <DeleteCategoryDialog category={PARENT} categoryList={[PARENT, CHILD]} onClose={vi.fn()} />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'delete.confirm' }));
    fireEvent.click(screen.getByRole('button', { name: 'delete.confirm' }));

    await screen.findByText('reassignChildrenRequired');
    expect(deleteCategory).not.toHaveBeenCalled();
  });

  it('requires a transaction target after a 422 instead of resubmitting an empty body', async () => {
    deleteCategory.mockResolvedValue({ status: 'error', code: 'UNPROCESSABLE_ENTITY' });
    render(<DeleteCategoryDialog category={LEAF} categoryList={[LEAF]} onClose={vi.fn()} />);

    fireEvent.click(screen.getByRole('button', { name: 'delete.confirm' }));

    await waitFor(() => {
      expect(deleteCategory).toHaveBeenCalledWith('l1', {});
    });

    await waitFor(() => {
      fireEvent.click(screen.getByRole('button', { name: 'delete.confirm' }));
      screen.getByText('reassignTransactionsRequired');
    });
    expect(deleteCategory).toHaveBeenCalledOnce();
  });
});

describe('DeleteCategoryDialog reset', () => {
  beforeAll(() => {
    globalThis.HTMLElement.prototype.scrollIntoView = () => {};
    globalThis.HTMLElement.prototype.hasPointerCapture = () => false;
    globalThis.HTMLElement.prototype.releasePointerCapture = () => {};
  });

  afterEach(() => {
    vi.clearAllMocks();
    Reflect.deleteProperty(globalThis.HTMLElement.prototype, 'getAnimations');
  });

  it('keeps the content while the closing popup is still mounted', () => {
    holdPopupMounted();
    const { showDialog } = renderDialog({ category: PARENT });
    clickConfirm();
    clickConfirm();

    showDialog({ category: null, categoryList: [LEAF, OTHER_PARENT, OTHER_CHILD] });

    screen.getByText('delete.reassignDescription Bills');
    screen.getByText('delete.reassignTransactionsLabel');
    screen.getByText('delete.reassignChildrenLabel');
    screen.getByText('reassignChildrenRequired');
  });

  it('starts over when the same category is reopened before the popup unmounts', () => {
    holdPopupMounted();
    const { showDialog } = renderDialog({ category: PARENT });
    clickConfirm();
    clickConfirm();
    showDialog({ category: null });
    screen.getByText('delete.title');

    showDialog({ category: PARENT });

    expectConfirmMode('Bills');
  });

  it('starts over when the same category is opened again after a cancel', async () => {
    const { showDialog } = renderDialog({ category: PARENT });
    clickConfirm();
    chooseTarget(TRANSACTION_TARGET_INDEX, 'Coffee');
    clickConfirm();
    screen.getByText('reassignChildrenRequired');
    expect(getTargetTextList()).toEqual(['Coffee', TARGET_PLACEHOLDER]);
    await closeDialog(showDialog);

    showDialog({ category: PARENT });

    expectFreshDialog('Bills');
  });

  it('starts over when the same category is opened again after a successful delete', async () => {
    deleteCategory.mockResolvedValue({ status: 'success' });
    const { onClose, showDialog } = renderDialog({ category: PARENT });
    confirmWithBothTargets('Coffee', 'Travel');
    await waitFor(() => {
      expect(onClose).toHaveBeenCalledOnce();
    });
    expect(deleteCategory).toHaveBeenCalledWith('p1', {
      reassignTransactionsToCategoryId: 'l1',
      reassignChildrenToParentId: 'p2',
    });
    await closeDialog(showDialog);

    showDialog({ category: PARENT });

    expectFreshDialog('Bills');
  });

  it('starts over when another category is targeted without closing', () => {
    const { showDialog } = renderDialog({ category: PARENT });
    clickConfirm();
    chooseTarget(TRANSACTION_TARGET_INDEX, 'Coffee');
    clickConfirm();
    screen.getByText('reassignChildrenRequired');

    showDialog({ category: OTHER_PARENT });

    expectFreshDialog('Travel');
  });

  it('keeps the error of a failed delete when the category object is refreshed', async () => {
    deleteCategory.mockResolvedValue({ status: 'error', code: 'INTERNAL_ERROR' });
    const { onClose, showDialog } = renderDialog({ category: LEAF });
    clickConfirm();
    await screen.findByText('INTERNAL_ERROR');

    showDialog({ category: { ...LEAF } });

    screen.getByText('INTERNAL_ERROR');
    expect(onClose).not.toHaveBeenCalled();
  });
});
