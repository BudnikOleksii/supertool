import type { ComponentProps, ReactElement } from 'react';

import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, onTestFinished, vi } from 'vitest';

import type { ActionState } from '@supertool/lib/src/action-state/action-state';
import { prepareDeferred } from '@supertool/port-fakes/src/prepare-deferred';

import type { AssignDefaultCategoriesAction } from '../api/create-assign-default-categories-action';
import type { CompleteOnboardingAction } from '../api/create-complete-onboarding-action';
import type { DefaultCategoriesResult } from '../model/default-categories-result';
import type { ImportSlotParams } from './CategoriesStep';

import { CategoriesStep } from './CategoriesStep';
import { TestMessages } from './test-support/TestMessages';

const { replace } = vi.hoisted(() => ({ replace: vi.fn() }));

vi.mock('@supertool/lib/src/i18n-navigation/navigation', () => ({
  Link: ({ children, ...props }: ComponentProps<'a'>) => <a {...props}>{children}</a>,
  useRouter: () => ({ replace }),
}));

const DEFAULTS_ADDED = {
  status: 'success',
  result: { topLevelCreated: 18, childrenCreated: 39 },
} as const;

const REPORT = {
  inserted: 6,
  skippedDuplicates: 2,
  topLevelCategoriesCreated: 3,
  childCategoriesCreated: 4,
  nearDuplicateClusterList: [],
};

const FAILURE_LIST = [
  ['CONFLICT', 'Some of these categories already exist.'],
  ['UNAUTHORIZED', 'The session is over. Sign in again.'],
  ['UNKNOWN', 'Something went wrong. Please try again.'],
] as const;

const assignDefaultsAction = vi.fn<AssignDefaultCategoriesAction>();
const completeAction = vi.fn<CompleteOnboardingAction>();

const USE_DEFAULTS = 'Use default categories';
const SKIP = 'Skip for now';

const ACTION_BY_BUTTON = {
  [USE_DEFAULTS]: assignDefaultsAction,
  [SKIP]: completeAction,
};

const ACTION_PAIR_LIST = [
  [USE_DEFAULTS, USE_DEFAULTS],
  [USE_DEFAULTS, SKIP],
  [SKIP, USE_DEFAULTS],
  [SKIP, SKIP],
] as const;

const renderImport = ({
  disabled,
  onPendingChange,
  onImported,
}: ImportSlotParams): ReactElement => (
  <>
    <button
      type="button"
      disabled={disabled}
      onClick={() => {
        onPendingChange(true);
      }}
    >
      Start the import
    </button>
    <button
      type="button"
      onClick={() => {
        onPendingChange(false);
        onImported(REPORT);
      }}
    >
      Finish the import
    </button>
  </>
);

const renderStep = (): void => {
  render(
    <CategoriesStep
      assignDefaultsAction={assignDefaultsAction}
      completeAction={completeAction}
      renderImport={renderImport}
    />,
    { wrapper: TestMessages },
  );
};

const click = (name: string): void => {
  fireEvent.click(screen.getByRole('button', { name }));
};

const expectDisabled = async (state: Record<string, boolean>): Promise<void> => {
  await waitFor(() => {
    const actual = Object.keys(state).map((name) => [
      name,
      screen.getByRole('button', { name }).hasAttribute('disabled'),
    ]);

    expect(Object.fromEntries(actual)).toEqual(state);
  });
};

const waitForMessage = async (text: string): Promise<void> => {
  await waitFor(() => {
    expect(screen.getAllByRole('alert').map((alert) => alert.textContent)).toEqual([text]);
  });
};

const startFailedAction = async (
  name: keyof typeof ACTION_BY_BUTTON,
  code: 'UNAUTHORIZED' | 'UNKNOWN',
): Promise<void> => {
  ACTION_BY_BUTTON[name].mockResolvedValueOnce({ status: 'error', code });
  renderStep();
  click(name);
  await screen.findByRole('alert');
  await expectDisabled({ [USE_DEFAULTS]: false, [SKIP]: false });
};

afterEach(() => {
  vi.resetAllMocks();
});

describe('CategoriesStep: the default categories', () => {
  it('are added once, with their counts', async () => {
    assignDefaultsAction.mockResolvedValue(DEFAULTS_ADDED);
    renderStep();

    click('Use default categories');

    await screen.findByText('Default categories added');
    screen.getByText('18 categories');
    screen.getByText('39 subcategories');
    await expectDisabled({ Continue: false, 'Use default categories': true });
    expect(assignDefaultsAction).toHaveBeenCalledOnce();
  });

  it.each(FAILURE_LIST)('say why they were not added: %s', async (code, text) => {
    assignDefaultsAction.mockResolvedValue({ status: 'error', code });
    renderStep();

    click('Use default categories');

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toBe(text);
    expect(screen.queryByRole('button', { name: 'Continue' })).toBeNull();
    await expectDisabled({ 'Use default categories': false });
  });

  it('say so when there is no answer', async () => {
    assignDefaultsAction.mockRejectedValue(new Error('network failure'));
    renderStep();

    click('Use default categories');

    await screen.findByText('Something went wrong. Please try again.');
  });
});

describe('CategoriesStep: the import', () => {
  it('is replaced by its counts and leaves the default categories available', async () => {
    renderStep();

    click('Start the import');
    click('Finish the import');

    await screen.findByText('Import complete');
    screen.getByText('6 transactions imported');
    screen.getByText('2 duplicates skipped');
    screen.getByText('3 categories created');
    screen.getByText('4 subcategories created');
    expect(screen.queryByRole('button', { name: 'Start the import' })).toBeNull();
    await expectDisabled({ Continue: false, 'Use default categories': false });
  });
});

describe('CategoriesStep: the end of the onboarding', () => {
  it('opens the dashboard after "Continue"', async () => {
    assignDefaultsAction.mockResolvedValue(DEFAULTS_ADDED);
    completeAction.mockResolvedValue({ status: 'success' });
    renderStep();

    click('Use default categories');
    await screen.findByText('Default categories added');
    await expectDisabled({ Continue: false });
    click('Continue');

    await waitFor(() => {
      expect(replace).toHaveBeenCalledExactlyOnceWith('/dashboard');
    });
    expect(completeAction).toHaveBeenCalledOnce();
  });

  it('opens the dashboard after "Skip for now", without any category', async () => {
    completeAction.mockResolvedValue({ status: 'success' });
    renderStep();

    click('Skip for now');

    await waitFor(() => {
      expect(replace).toHaveBeenCalledExactlyOnceWith('/dashboard');
    });
    expect(completeAction).toHaveBeenCalledOnce();
    expect(assignDefaultsAction).not.toHaveBeenCalled();
  });

  it.each(FAILURE_LIST)('stays on the step when it fails: %s', async (code, text) => {
    completeAction.mockResolvedValue({ status: 'error', code });
    renderStep();

    click('Skip for now');

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toBe(text);
    expect(replace).not.toHaveBeenCalled();
    await expectDisabled({ 'Skip for now': false });
  });
});

describe('CategoriesStep: one action at a time', () => {
  it('locks the default categories and the end while the import runs', async () => {
    assignDefaultsAction.mockResolvedValue(DEFAULTS_ADDED);
    renderStep();
    click('Use default categories');
    await screen.findByText('Default categories added');
    await expectDisabled({ 'Start the import': false });

    click('Start the import');
    await expectDisabled({ Continue: true, 'Skip for now': true });

    click('Finish the import');
    await expectDisabled({ Continue: false, 'Skip for now': false });
  });

  it('locks a first use of the default categories while the import runs', async () => {
    renderStep();

    click('Start the import');
    await expectDisabled({ 'Use default categories': true, 'Skip for now': true });

    click('Finish the import');
    await expectDisabled({ 'Use default categories': false, 'Skip for now': false });
  });

  it('locks the import and the end while the default categories are added', async () => {
    const assignment = prepareDeferred<DefaultCategoriesResult>();
    assignDefaultsAction.mockReturnValue(assignment.promise);
    renderStep();

    click('Use default categories');
    await expectDisabled({ 'Start the import': true, 'Skip for now': true });

    assignment.resolve(DEFAULTS_ADDED);
    await expectDisabled({ 'Start the import': false, 'Skip for now': false });
  });

  it('locks the default categories and the import while the onboarding ends', async () => {
    const completion = prepareDeferred<ActionState>();
    completeAction.mockReturnValue(completion.promise);
    renderStep();

    click('Skip for now');
    await expectDisabled({ 'Use default categories': true, 'Start the import': true });

    completion.resolve({ status: 'error', code: 'UNKNOWN' });
    await expectDisabled({ 'Use default categories': false, 'Start the import': false });
  });
});

describe('CategoriesStep: the next try after a failure', () => {
  it.each(ACTION_PAIR_LIST)(
    'hides the message of "%s" while "%s" runs',
    async (failedName, nextName) => {
      const request = prepareDeferred<{ status: 'error'; code: 'UNKNOWN' }>();
      onTestFinished(async () => {
        await act(async () => {
          request.resolve({ status: 'error', code: 'UNKNOWN' });
          await Promise.resolve();
        });
      });
      await startFailedAction(failedName, 'UNKNOWN');

      ACTION_BY_BUTTON[nextName].mockReturnValueOnce(request.promise);
      click(nextName);
      await expectDisabled({ [USE_DEFAULTS]: true, [SKIP]: true });
      expect(screen.queryByRole('alert')).toBeNull();
    },
  );

  it.each([USE_DEFAULTS, SKIP] as const)(
    'hides the message of "%s" while the import runs, and after it',
    async (failedName) => {
      await startFailedAction(failedName, 'UNKNOWN');

      click('Start the import');
      await expectDisabled({ [USE_DEFAULTS]: true, [SKIP]: true });
      expect(screen.queryByRole('alert')).toBeNull();

      click('Finish the import');
      await screen.findByText('Import complete');
      expect(screen.queryByRole('alert')).toBeNull();
    },
  );

  it('hides the message when an import succeeds that did not report its start', async () => {
    await startFailedAction(SKIP, 'UNKNOWN');

    click('Finish the import');

    await screen.findByText('Import complete');
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it.each([USE_DEFAULTS, SKIP] as const)(
    'shows the message of the new failure of "%s"',
    async (name) => {
      await startFailedAction(name, 'UNAUTHORIZED');
      await waitForMessage('The session is over. Sign in again.');

      ACTION_BY_BUTTON[name].mockResolvedValueOnce({ status: 'error', code: 'UNKNOWN' });
      click(name);

      await waitForMessage('Something went wrong. Please try again.');
      await expectDisabled({ [name]: false });
    },
  );
});
