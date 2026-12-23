import { fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import type { CategoryResponseDto } from '@supertool/core/src/api-contract/types.gen';

import type { DeleteCategoryAction } from '../../api/create-delete-category-action';

import { buildCategory } from '../test-support/build-category';
import { renderWithMessages } from '../test-support/render-with-messages';
import { DeleteCategoryDialog } from './DeleteCategoryDialog';

vi.mock('@supertool/entities/src/session/ui/SessionExpiredMessage', () => ({
  SessionExpiredMessage: () => 'session expired',
}));

const deleteAction = vi.fn<DeleteCategoryAction>();

const PARENT = buildCategory({ id: 'p1', name: 'Bills', parentId: null });
const CHILD = buildCategory({ id: 'c1', name: 'Water', parentId: 'p1' });
const LEAF = buildCategory({ id: 'l1', name: 'Coffee', parentId: null });

const OTHER_PARENT = buildCategory({ id: 'p2', name: 'Travel', parentId: null });
const OTHER_CHILD = buildCategory({ id: 'c2', name: 'Hotels', parentId: 'p2' });
const CATEGORY_LIST = [PARENT, CHILD, LEAF, OTHER_PARENT, OTHER_CHILD];
const TRANSACTION_TARGET_INDEX = 0;
const CHILDREN_TARGET_INDEX = 1;
const TARGET_PLACEHOLDER = 'Select a category';

interface DialogProps {
  category: CategoryResponseDto | null;
  categoryList?: CategoryResponseDto[];
}

const renderDialog = (initialProps: DialogProps) => {
  const onClose = vi.fn();
  const buildDialog = ({ category, categoryList = CATEGORY_LIST }: DialogProps) => (
    <DeleteCategoryDialog
      category={category}
      categoryList={categoryList}
      deleteAction={deleteAction}
      onClose={onClose}
    />
  );
  const { rerender } = renderWithMessages(buildDialog(initialProps));

  return {
    onClose,
    showDialog: (props: DialogProps) => {
      rerender(buildDialog(props));
    },
  };
};

const clickConfirm = () => {
  fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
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
    expect(screen.queryByText('Delete category')).toBeNull();
  });
};

const holdPopupMounted = () => {
  Object.defineProperty(globalThis.HTMLElement.prototype, 'getAnimations', {
    configurable: true,
    value: () => [{ finished: Promise.race([]) }],
  });
};

const expectConfirmMode = (categoryName: string) => {
  screen.getByText(`Delete “${categoryName}”? This action cannot be undone.`);
  expect(screen.queryByText('Move transactions to')).toBeNull();
  expect(screen.queryByText('Move subcategories to')).toBeNull();
  expect(screen.queryByText('Choose where to move the subcategories.')).toBeNull();
};

const expectFreshDialog = (categoryName: string) => {
  expectConfirmMode(categoryName);
  clickConfirm();
  expect(getTargetTextList()).toEqual([TARGET_PLACEHOLDER, TARGET_PLACEHOLDER]);
};

describe('DeleteCategoryDialog', () => {
  afterEach(() => {
    deleteAction.mockReset();
  });

  it('switches to the reassignment variant when the category has children', () => {
    renderDialog({ category: PARENT, categoryList: [PARENT, CHILD] });

    clickConfirm();

    screen.getByText('Move transactions to');
    screen.getByText('Move subcategories to');
    expect(deleteAction).not.toHaveBeenCalled();
  });

  it('deletes directly when the category has no children', async () => {
    deleteAction.mockResolvedValue({ status: 'success' });
    renderDialog({ category: LEAF, categoryList: [LEAF] });

    clickConfirm();

    await waitFor(() => {
      expect(deleteAction).toHaveBeenCalledWith({ id: 'l1', reassignment: {} });
    });
  });

  it('blocks deletion until a subcategory target is chosen instead of defaulting to top level', async () => {
    renderDialog({ category: PARENT, categoryList: [PARENT, CHILD] });

    clickConfirm();
    clickConfirm();

    await screen.findByText('Choose where to move the subcategories.');
    expect(deleteAction).not.toHaveBeenCalled();
  });

  it('requires a transaction target after a 422 instead of resubmitting an empty body', async () => {
    deleteAction.mockResolvedValue({ status: 'error', code: 'UNPROCESSABLE_ENTITY' });
    renderDialog({ category: LEAF, categoryList: [LEAF] });

    clickConfirm();

    await waitFor(() => {
      expect(deleteAction).toHaveBeenCalledWith({ id: 'l1', reassignment: {} });
    });

    await waitFor(() => {
      clickConfirm();
      screen.getByText('Choose where to move the transactions.');
    });
    expect(deleteAction).toHaveBeenCalledOnce();
  });
});

describe('DeleteCategoryDialog reset', () => {
  beforeAll(() => {
    globalThis.HTMLElement.prototype.scrollIntoView = () => {};
    globalThis.HTMLElement.prototype.hasPointerCapture = () => false;
    globalThis.HTMLElement.prototype.releasePointerCapture = () => {};
  });

  afterEach(() => {
    deleteAction.mockReset();
    Reflect.deleteProperty(globalThis.HTMLElement.prototype, 'getAnimations');
  });

  it('keeps the content while the closing popup is still mounted', () => {
    holdPopupMounted();
    const { showDialog } = renderDialog({ category: PARENT });
    clickConfirm();
    clickConfirm();

    showDialog({ category: null, categoryList: [LEAF, OTHER_PARENT, OTHER_CHILD] });

    screen.getByText('“Bills” still has linked items.');
    screen.getByText('Move transactions to');
    screen.getByText('Move subcategories to');
    screen.getByText('Choose where to move the subcategories.');
  });

  it('starts over when the same category is reopened before the popup unmounts', () => {
    holdPopupMounted();
    const { showDialog } = renderDialog({ category: PARENT });
    clickConfirm();
    clickConfirm();
    showDialog({ category: null });
    screen.getByText('Delete category');

    showDialog({ category: PARENT });

    expectConfirmMode('Bills');
  });

  it('starts over when the same category is opened again after a cancel', async () => {
    const { showDialog } = renderDialog({ category: PARENT });
    clickConfirm();
    chooseTarget(TRANSACTION_TARGET_INDEX, 'Coffee');
    clickConfirm();
    screen.getByText('Choose where to move the subcategories.');
    expect(getTargetTextList()).toEqual(['Coffee', TARGET_PLACEHOLDER]);
    await closeDialog(showDialog);

    showDialog({ category: PARENT });

    expectFreshDialog('Bills');
  });

  it('starts over when the same category is opened again after a successful delete', async () => {
    deleteAction.mockResolvedValue({ status: 'success' });
    const { onClose, showDialog } = renderDialog({ category: PARENT });
    confirmWithBothTargets('Coffee', 'Travel');
    await waitFor(() => {
      expect(onClose).toHaveBeenCalledOnce();
    });
    expect(deleteAction).toHaveBeenCalledWith({
      id: 'p1',
      reassignment: { reassignTransactionsToCategoryId: 'l1', reassignChildrenToParentId: 'p2' },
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
    screen.getByText('Choose where to move the subcategories.');

    showDialog({ category: OTHER_PARENT });

    expectFreshDialog('Travel');
  });

  it('keeps the error of a failed delete when the category object is refreshed', async () => {
    deleteAction.mockResolvedValue({ status: 'error', code: 'INTERNAL_ERROR' });
    const { onClose, showDialog } = renderDialog({ category: LEAF });
    clickConfirm();
    await screen.findByText('Something went wrong.');

    showDialog({ category: { ...LEAF } });

    screen.getByText('Something went wrong.');
    expect(onClose).not.toHaveBeenCalled();
  });
});
