import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, onTestFinished, vi } from 'vitest';

import type { CategoryResponseDto } from '@supertool/core/src/api-contract/types.gen';
import type { AppErrorCode } from '@supertool/core/src/app-error/app-error';
import type { ActionState } from '@supertool/lib/src/action-state/action-state';
import { prepareDeferred } from '@supertool/port-fakes/src/prepare-deferred';

import type { DeleteCategoryAction } from '../../api/create-delete-category-action';

import { buildCategory } from '../test-support/build-category';
import { TestMessages } from '../test-support/TestMessages';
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
const CONNECTION_ERROR = new TypeError('Failed to fetch');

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
  const { rerender } = render(buildDialog(initialProps), { wrapper: TestMessages });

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

const getTargetTrigger = (fieldIndex: number): HTMLElement => {
  const trigger = screen.getAllByRole('combobox')[fieldIndex];

  if (trigger === undefined) {
    throw new Error(`No target field at index ${fieldIndex}`);
  }

  return trigger;
};

const chooseTarget = (fieldIndex: number, optionName: string) => {
  fireEvent.click(getTargetTrigger(fieldIndex));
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

const waitForConfirmButton = async ({ isDisabled }: { isDisabled: boolean }): Promise<void> => {
  await waitFor(() => {
    expect(screen.getByRole('button', { name: 'Delete' })).toHaveProperty('disabled', isDisabled);
  });
};

const waitForOnlyMessage = async (text: string): Promise<void> => {
  await waitFor(() => {
    expect(screen.getAllByRole('alert').map(({ textContent }) => textContent)).toEqual([text]);
  });
  await waitForConfirmButton({ isDisabled: false });
};

const holdRequestAfterFailure = (code: AppErrorCode): void => {
  const nextRequest = prepareDeferred<ActionState>();
  onTestFinished(async () => {
    await act(async () => {
      nextRequest.resolve({ status: 'success' });
      await nextRequest.promise;
    });
  });
  deleteAction
    .mockResolvedValueOnce({ status: 'error', code })
    .mockReturnValueOnce(nextRequest.promise);
};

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
  expect(screen.queryByText('Move transactions and recurring transactions to')).toBeNull();
  expect(screen.queryByText('Move subcategories to')).toBeNull();
  expect(screen.queryByText('Choose where to move the subcategories.')).toBeNull();
};

const expectFreshDialog = (categoryName: string) => {
  expectConfirmMode(categoryName);
  clickConfirm();
  expect(getTargetTextList()).toEqual([TARGET_PLACEHOLDER, TARGET_PLACEHOLDER]);
};

beforeAll(() => {
  globalThis.HTMLElement.prototype.scrollIntoView = () => {};
  globalThis.HTMLElement.prototype.hasPointerCapture = () => false;
  globalThis.HTMLElement.prototype.releasePointerCapture = () => {};
});

describe('DeleteCategoryDialog', () => {
  afterEach(() => {
    deleteAction.mockReset();
  });

  it('switches to the reassignment variant when the category has children', () => {
    renderDialog({ category: PARENT, categoryList: [PARENT, CHILD] });

    clickConfirm();

    screen.getByText('Move transactions and recurring transactions to');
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

    await screen.findByText('This category has linked items.');
    expect(deleteAction).toHaveBeenCalledWith({ id: 'l1', reassignment: {} });

    await waitFor(() => {
      clickConfirm();
      screen.getByText('Choose where to move the transactions and recurring transactions.');
    });
    expect(deleteAction).toHaveBeenCalledOnce();
  });

  it('asks where to move the linked items after a 422 and sends the chosen target', async () => {
    deleteAction
      .mockResolvedValueOnce({ status: 'error', code: 'UNPROCESSABLE_ENTITY' })
      .mockResolvedValueOnce({ status: 'success' });
    const { onClose } = renderDialog({ category: LEAF });
    clickConfirm();
    await waitForOnlyMessage('This category has linked items.');
    screen.getByText('Move transactions and recurring transactions to');
    expect(screen.queryByText('Move subcategories to')).toBeNull();

    chooseTarget(TRANSACTION_TARGET_INDEX, 'Travel');
    clickConfirm();

    await waitFor(() => {
      expect(onClose).toHaveBeenCalledOnce();
    });
    expect(deleteAction).toHaveBeenLastCalledWith({
      id: 'l1',
      reassignment: { reassignTransactionsToCategoryId: 'p2' },
    });
  });

  it('says that the chosen targets were rejected and keeps them after a 422', async () => {
    deleteAction.mockResolvedValue({ status: 'error', code: 'UNPROCESSABLE_ENTITY' });
    renderDialog({ category: PARENT });

    confirmWithBothTargets('Coffee', 'Travel');

    await screen.findByText('The items cannot be moved this way.');
    expect(screen.queryByText('This category has linked items.')).toBeNull();
    expect(getTargetTextList()).toEqual(['Coffee', 'Travel']);
  });
});

describe('DeleteCategoryDialog: a chosen target that leaves the list', () => {
  afterEach(() => {
    deleteAction.mockReset();
  });

  it('says that both targets are unknown and still sends them', async () => {
    deleteAction.mockResolvedValue({ status: 'success' });
    const { showDialog } = renderDialog({ category: PARENT });
    clickConfirm();
    chooseTarget(TRANSACTION_TARGET_INDEX, 'Coffee');
    chooseTarget(CHILDREN_TARGET_INDEX, 'Travel');

    showDialog({ category: PARENT, categoryList: [PARENT, CHILD] });

    expect(getTargetTextList()).toEqual(['Unknown category', 'Unknown category']);
    clickConfirm();
    await waitFor(() => {
      expect(deleteAction).toHaveBeenCalledExactlyOnceWith({
        id: 'p1',
        reassignment: { reassignTransactionsToCategoryId: 'l1', reassignChildrenToParentId: 'p2' },
      });
    });
  });

  it('keeps the placeholder of a field without a choice', () => {
    const { showDialog } = renderDialog({ category: PARENT });
    clickConfirm();
    chooseTarget(TRANSACTION_TARGET_INDEX, 'Coffee');

    showDialog({ category: PARENT, categoryList: [PARENT, CHILD] });

    expect(getTargetTextList()).toEqual(['Unknown category', TARGET_PLACEHOLDER]);
  });
});

describe('DeleteCategoryDialog reset', () => {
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
    screen.getByText('Move transactions and recurring transactions to');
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

const openChildrenTargets = (
  category: CategoryResponseDto,
  categoryList: CategoryResponseDto[],
) => {
  renderDialog({ category, categoryList });
  clickConfirm();
  fireEvent.click(getTargetTrigger(CHILDREN_TARGET_INDEX));

  return screen.getAllByRole('option').map((option) => option.textContent);
};

describe('DeleteCategoryDialog: two category levels', () => {
  afterEach(() => {
    deleteAction.mockReset();
  });

  it('does not offer subcategories as the new parent of the subcategories', () => {
    expect(openChildrenTargets(PARENT, CATEGORY_LIST)).toEqual([
      'Top level (no parent)',
      'Coffee',
      'Travel',
    ]);
  });

  it('offers only the top level when a subcategory has subcategories', () => {
    const thirdLevel = buildCategory({ id: 't1', name: 'Hot water', parentId: 'c1' });

    expect(openChildrenTargets(PARENT, [...CATEGORY_LIST, thirdLevel])).toEqual([
      'Top level (no parent)',
    ]);
  });
});

describe('DeleteCategoryDialog: a delete that is still running', () => {
  afterEach(() => {
    deleteAction.mockReset();
  });

  it('cannot be cancelled, so its end never reaches the dialog of another category', async () => {
    const request = prepareDeferred<ActionState>();
    deleteAction.mockReturnValue(request.promise);
    const { onClose } = renderDialog({ category: LEAF });
    clickConfirm();
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Cancel' })).toHaveProperty('disabled', true);
    });

    fireEvent.keyDown(screen.getByRole('alertdialog'), { key: 'Escape' });
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onClose).not.toHaveBeenCalled();

    request.resolve({ status: 'success' });
    await waitFor(() => {
      expect(onClose).toHaveBeenCalledOnce();
    });
  });

  it('can be cancelled again after it failed', async () => {
    deleteAction.mockResolvedValue({ status: 'error', code: 'UNKNOWN' });
    const { onClose } = renderDialog({ category: LEAF });
    clickConfirm();
    await screen.findByText('Something went wrong.');
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Cancel' })).toHaveProperty('disabled', false);
    });

    fireEvent.keyDown(screen.getByRole('alertdialog'), { key: 'Escape' });

    expect(onClose).toHaveBeenCalledOnce();
  });
});

describe('DeleteCategoryDialog: a new try after a failure', () => {
  afterEach(() => {
    deleteAction.mockReset();
  });

  it('removes the message of a failed request while the next request runs', async () => {
    holdRequestAfterFailure('INTERNAL_ERROR');
    renderDialog({ category: LEAF });
    clickConfirm();
    await waitForOnlyMessage('Something went wrong.');

    clickConfirm();
    await waitForConfirmButton({ isDisabled: true });

    expectConfirmMode('Coffee');
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('removes the message of rejected targets while the next request runs, and keeps the targets', async () => {
    holdRequestAfterFailure('UNPROCESSABLE_ENTITY');
    renderDialog({ category: PARENT });
    confirmWithBothTargets('Coffee', 'Travel');
    await waitForOnlyMessage('The items cannot be moved this way.');

    clickConfirm();
    await waitForConfirmButton({ isDisabled: true });

    expect(getTargetTextList()).toEqual(['Coffee', 'Travel']);
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('shows only the message of the next request when that fails as well', async () => {
    deleteAction
      .mockResolvedValueOnce({ status: 'error', code: 'UNAUTHORIZED' })
      .mockResolvedValueOnce({ status: 'error', code: 'INTERNAL_ERROR' });
    renderDialog({ category: LEAF });
    clickConfirm();
    await waitForOnlyMessage('session expired');

    clickConfirm();

    await waitForOnlyMessage('Something went wrong.');
    expectConfirmMode('Coffee');
  });

  it('keeps the chosen targets after each of two failures and shows only the last message', async () => {
    deleteAction
      .mockResolvedValueOnce({ status: 'error', code: 'UNPROCESSABLE_ENTITY' })
      .mockResolvedValueOnce({ status: 'error', code: 'INTERNAL_ERROR' });
    renderDialog({ category: PARENT });
    confirmWithBothTargets('Coffee', 'Travel');
    await waitForOnlyMessage('The items cannot be moved this way.');
    expect(getTargetTextList()).toEqual(['Coffee', 'Travel']);

    clickConfirm();

    await waitForOnlyMessage('Something went wrong.');
    expect(getTargetTextList()).toEqual(['Coffee', 'Travel']);
    const expectedInput = {
      id: 'p1',
      reassignment: { reassignTransactionsToCategoryId: 'l1', reassignChildrenToParentId: 'p2' },
    };
    expect(deleteAction.mock.calls).toEqual([[expectedInput], [expectedInput]]);
  });
});

describe('DeleteCategoryDialog: a delete without an answer', () => {
  afterEach(() => {
    deleteAction.mockReset();
  });

  it('stays open with a message and asks for no target', async () => {
    deleteAction.mockRejectedValueOnce(CONNECTION_ERROR);
    const { onClose } = renderDialog({ category: LEAF });

    clickConfirm();

    await waitForOnlyMessage('Something went wrong.');
    expectConfirmMode('Coffee');
    expect(onClose).not.toHaveBeenCalled();
  });

  it('keeps the chosen targets, sends them again and closes when that succeeds', async () => {
    deleteAction
      .mockRejectedValueOnce(CONNECTION_ERROR)
      .mockResolvedValueOnce({ status: 'success' });
    const { onClose } = renderDialog({ category: PARENT });
    confirmWithBothTargets('Coffee', 'Travel');
    await waitForOnlyMessage('Something went wrong.');
    expect(getTargetTextList()).toEqual(['Coffee', 'Travel']);
    expect(onClose).not.toHaveBeenCalled();

    clickConfirm();

    await waitFor(() => {
      expect(onClose).toHaveBeenCalledOnce();
    });
    const expectedInput = {
      id: 'p1',
      reassignment: { reassignTransactionsToCategoryId: 'l1', reassignChildrenToParentId: 'p2' },
    };
    expect(deleteAction.mock.calls).toEqual([[expectedInput], [expectedInput]]);
  });
});

const refuseChosenTransactionTarget = async () => {
  deleteAction
    .mockResolvedValueOnce({ status: 'error', code: 'UNPROCESSABLE_ENTITY' })
    .mockResolvedValueOnce({ status: 'error', code: 'UNPROCESSABLE_ENTITY' })
    .mockResolvedValueOnce({ status: 'success' });
  const dialog = renderDialog({ category: LEAF });
  clickConfirm();
  await waitForOnlyMessage('This category has linked items.');
  chooseTarget(TRANSACTION_TARGET_INDEX, 'Travel');
  clickConfirm();
  await waitForOnlyMessage('The items cannot be moved this way.');

  return dialog;
};

describe('DeleteCategoryDialog: a subcategory that was added after the page had loaded', () => {
  const NEW_CHILD = buildCategory({ id: 'n1', name: 'Beans', parentId: 'l1' });
  const LIST_WITH_NEW_CHILD = [...CATEGORY_LIST, NEW_CHILD];
  const LIST_AFTER_DELETE = CATEGORY_LIST.filter(({ id }) => id !== LEAF.id);

  afterEach(() => {
    deleteAction.mockReset();
    Reflect.deleteProperty(globalThis.HTMLElement.prototype, 'getAnimations');
  });

  const refuseForNewChild = async () => {
    deleteAction
      .mockResolvedValueOnce({ status: 'error', code: 'UNPROCESSABLE_ENTITY' })
      .mockResolvedValueOnce({ status: 'success' });
    const dialog = renderDialog({ category: LEAF });
    clickConfirm();
    await waitForOnlyMessage('This category has linked items.');
    dialog.showDialog({ category: LEAF, categoryList: LIST_WITH_NEW_CHILD });

    return dialog;
  };

  it('asks where to move it and finishes the delete with the choice', async () => {
    const { onClose } = await refuseForNewChild();
    screen.getByText('Move subcategories to');

    clickConfirm();
    await waitForOnlyMessage('Choose where to move the subcategories.');
    expect(deleteAction).toHaveBeenCalledOnce();

    chooseTarget(CHILDREN_TARGET_INDEX, 'Top level (no parent)');
    clickConfirm();
    await waitFor(() => {
      expect(onClose).toHaveBeenCalledOnce();
    });
    expect(deleteAction).toHaveBeenLastCalledWith({
      id: 'l1',
      reassignment: { reassignChildrenToParentId: null },
    });
  });

  it('keeps the target of the transactions that was chosen before and sends it too', async () => {
    const { onClose, showDialog } = await refuseChosenTransactionTarget();

    showDialog({ category: LEAF, categoryList: LIST_WITH_NEW_CHILD });

    expect(getTargetTextList()).toEqual(['Travel', TARGET_PLACEHOLDER]);
    chooseTarget(CHILDREN_TARGET_INDEX, 'Bills');
    clickConfirm();
    await waitFor(() => {
      expect(onClose).toHaveBeenCalledOnce();
    });
    expect(deleteAction).toHaveBeenLastCalledWith({
      id: 'l1',
      reassignment: { reassignTransactionsToCategoryId: 'p2', reassignChildrenToParentId: 'p1' },
    });
  });

  it('keeps the field in the closing popup when the list has neither category any more', async () => {
    holdPopupMounted();
    const { showDialog } = await refuseForNewChild();

    showDialog({ category: LEAF, categoryList: LIST_AFTER_DELETE });
    screen.getByText('Move subcategories to');
    showDialog({ category: null, categoryList: LIST_AFTER_DELETE });

    screen.getByText('Move subcategories to');
  });
});

describe('DeleteCategoryDialog: a name that is taken in the chosen place', () => {
  afterEach(() => {
    deleteAction.mockReset();
  });

  it('names the collision, keeps the targets and deletes after another choice', async () => {
    deleteAction
      .mockResolvedValueOnce({ status: 'error', code: 'SUBCATEGORY_NAME_TAKEN' })
      .mockResolvedValueOnce({ status: 'success' });
    const { onClose } = renderDialog({ category: PARENT });
    confirmWithBothTargets('Coffee', 'Travel');

    await waitForOnlyMessage('A subcategory has a name that is taken there.');
    expect(getTargetTextList()).toEqual(['Coffee', 'Travel']);
    expect(onClose).not.toHaveBeenCalled();

    chooseTarget(CHILDREN_TARGET_INDEX, 'Top level (no parent)');
    clickConfirm();
    await waitFor(() => {
      expect(onClose).toHaveBeenCalledOnce();
    });
    expect(deleteAction).toHaveBeenLastCalledWith({
      id: 'p1',
      reassignment: { reassignTransactionsToCategoryId: 'l1', reassignChildrenToParentId: null },
    });
  });
});

const waitForFirstFocus = async (): Promise<void> => {
  await waitFor(() => {
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Cancel' }));
  });
};

const confirmWithFocus = async (): Promise<void> => {
  screen.getByRole('button', { name: 'Delete' }).focus();
  clickConfirm();
  await waitForConfirmButton({ isDisabled: true });
};

const confirmTargetsWithFocus = async (): Promise<void> => {
  await waitForFirstFocus();
  clickConfirm();
  chooseTarget(TRANSACTION_TARGET_INDEX, 'Coffee');
  chooseTarget(CHILDREN_TARGET_INDEX, 'Travel');
  await waitFor(() => {
    expect(document.activeElement).toBe(getTargetTrigger(CHILDREN_TARGET_INDEX));
  });
  await confirmWithFocus();
};

const loseFocusOfDisabledButton = (): void => {
  act(() => {
    screen.getByRole('button', { name: 'Delete' }).blur();
  });
};

const waitForFocusOnConfirm = async (): Promise<void> => {
  await waitFor(() => {
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Delete' }));
  });
};

describe('DeleteCategoryDialog: the focus after a delete that fails', () => {
  afterEach(() => {
    deleteAction.mockReset();
  });

  it.each<[string, () => Promise<ActionState>, string]>([
    [
      'an error that asks for nothing',
      async () => ({ status: 'error', code: 'INTERNAL_ERROR' }),
      'Something went wrong.',
    ],
    ['no answer', async () => Promise.reject(CONNECTION_ERROR), 'Something went wrong.'],
    [
      'an error that makes the dialog ask for a target',
      async () => ({ status: 'error', code: 'UNPROCESSABLE_ENTITY' }),
      'This category has linked items.',
    ],
  ])('returns to the confirm button after %s', async (_name, settle, message) => {
    const { promise, resolve } = prepareDeferred<undefined>();
    deleteAction.mockReturnValueOnce(promise.then(settle));
    renderDialog({ category: LEAF });
    await waitForFirstFocus();
    await confirmWithFocus();
    loseFocusOfDisabledButton();

    resolve(undefined);
    await waitForOnlyMessage(message);

    await waitForFocusOnConfirm();
  });

  it('returns to the confirm button after rejected targets', async () => {
    const { promise, resolve } = prepareDeferred<ActionState>();
    deleteAction.mockReturnValueOnce(promise);
    renderDialog({ category: PARENT });
    await confirmTargetsWithFocus();
    loseFocusOfDisabledButton();

    resolve({ status: 'error', code: 'UNPROCESSABLE_ENTITY' });
    await waitForOnlyMessage('The items cannot be moved this way.');

    await waitForFocusOnConfirm();
  });

  it('stays on the target field to which the user moved it during the request', async () => {
    const { promise, resolve } = prepareDeferred<ActionState>();
    deleteAction.mockReturnValueOnce(promise);
    renderDialog({ category: PARENT });
    await confirmTargetsWithFocus();
    act(() => {
      getTargetTrigger(CHILDREN_TARGET_INDEX).focus();
    });

    resolve({ status: 'error', code: 'UNPROCESSABLE_ENTITY' });
    await waitForOnlyMessage('The items cannot be moved this way.');

    expect(document.activeElement).toBe(getTargetTrigger(CHILDREN_TARGET_INDEX));
  });
});
