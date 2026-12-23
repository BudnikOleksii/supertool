# Templates of a feature slice

A mutation with one button: the smallest slice with `api`, `model` and `ui`. For an action that returns data and for a slot, read the reference slices.

Replace the placeholders everywhere, also in the paths:

| Placeholder | Meaning | Example |
|---|---|---|
| `__slice__`, `__sliceKey__` | The slice, kebab-case and camelCase | `transaction-pin`, `transactionPin` |
| `__action__`, `__actionKey__`, `__Action__` | Verb and noun of the action, kebab-case, camelCase, PascalCase | `pin-transaction`, `pinTransaction`, `PinTransaction` |
| `__verb__` | The verb, as in the prop `<verb>Action` | `pin` |
| `__component__`, `__Component__` | The public component, kebab-case and PascalCase | `pin-button`, `PinButton` |

The port method (`transactions.remove`), the route and the rule in `model` are examples: put your own there.

## `packages/features/src/__slice__/model/check-can-__action__.ts`

```ts
interface CheckCan__Action__Params {
  id: string;
}

export const checkCan__Action__ = ({ id }: CheckCan__Action__Params): boolean => id !== '';
```

## `packages/features/src/__slice__/model/check-can-__action__.test.ts`

```ts
import { describe, expect, it } from 'vitest';

import { checkCan__Action__ } from './check-can-__action__';

describe('checkCan__Action__', () => {
  it('needs an id', () => {
    expect(checkCan__Action__({ id: 'transaction-1' })).toBe(true);
    expect(checkCan__Action__({ id: '' })).toBe(false);
  });
});
```

## `packages/features/src/__slice__/api/create-__action__-action.ts`

```ts
import 'server-only';
import { revalidatePath } from 'next/cache';

import { ROUTES } from '@supertool/config/src/routes/routes';
import type { ServerPorts } from '@supertool/core/src/ports/registry';
import type { ActionState } from '@supertool/lib/src/action-state/action-state';
import { toActionState } from '@supertool/lib/src/action-state/to-action-state';

export interface __Action__Input {
  id: string;
}

export const create__Action__Action =
  ({ backendApi }: Pick<ServerPorts, 'backendApi'>) =>
  async ({ id }: __Action__Input): Promise<ActionState> => {
    try {
      await backendApi.transactions.remove(id);
    } catch (error) {
      return toActionState(error);
    }

    revalidatePath(ROUTES.transactions);

    return { status: 'success' };
  };

export type __Action__Action = ReturnType<typeof create__Action__Action>;
```

## `packages/features/src/__slice__/api/create-__action__-action.test.ts`

```ts
import { afterEach, describe, expect, it, vi } from 'vitest';

import { AppError } from '@supertool/core/src/app-error/app-error';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';
import type { BackendApi } from '@supertool/core/src/ports/backend-api';
import { createFakeServerPorts } from '@supertool/port-fakes/src/create-fake-server-ports';

import { create__Action__Action } from './create-__action__-action';

const { revalidatePath } = vi.hoisted(() => ({ revalidatePath: vi.fn() }));

vi.mock('server-only', () => ({}));

vi.mock('next/cache', () => ({ revalidatePath }));

const remove = vi.fn<BackendApi['transactions']['remove']>();
const __actionKey__ = create__Action__Action(
  createFakeServerPorts({ backendApi: { transactions: { remove } } }),
);

describe('create__Action__Action', () => {
  afterEach(() => {
    vi.resetAllMocks();
  });

  it('calls the API and refreshes the page', async () => {
    remove.mockResolvedValue(undefined);

    expect(await __actionKey__({ id: 'transaction-1' })).toEqual({ status: 'success' });
    expect(remove).toHaveBeenCalledExactlyOnceWith('transaction-1');
    expect(revalidatePath).toHaveBeenCalledExactlyOnceWith('/transactions');
  });

  it('answers a failure with its code and refreshes nothing', async () => {
    remove.mockRejectedValue(new AppError({ code: ErrorCode.NotFound, message: 'Not found' }));

    expect(await __actionKey__({ id: 'transaction-1' })).toEqual({
      status: 'error',
      code: 'NOT_FOUND',
      message: 'Not found',
    });
    expect(revalidatePath).not.toHaveBeenCalled();
  });
});
```

## `packages/app-shell/src/server-actions/__slice__.ts`

```ts
'use server';

import type { __Action__Input } from '@supertool/features/src/__slice__/api/create-__action__-action';
import { create__Action__Action } from '@supertool/features/src/__slice__/api/create-__action__-action';
import type { ActionState } from '@supertool/lib/src/action-state/action-state';

import { createServerPorts } from '../composition/create-server-ports';

export const __actionKey__ = async (input: __Action__Input): Promise<ActionState> =>
  create__Action__Action(await createServerPorts())(input);
```

## `packages/app-shell/src/server-actions/__slice__.test.ts`

```ts
import { describe, expect, it, vi } from 'vitest';

import { AppError } from '@supertool/core/src/app-error/app-error';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';
import type { ServerPorts } from '@supertool/core/src/ports/registry';
import { createFakeServerPorts } from '@supertool/port-fakes/src/create-fake-server-ports';

import { __actionKey__ } from './__slice__';

const { createServerPorts } = vi.hoisted(() => ({
  createServerPorts: vi.fn<() => Promise<Pick<ServerPorts, 'backendApi'>>>(),
}));

vi.mock('server-only', () => ({}));

vi.mock('../composition/create-server-ports', () => ({ createServerPorts }));

describe('__actionKey__', () => {
  it('runs with the ports of the request', async () => {
    const remove = vi
      .fn()
      .mockRejectedValue(new AppError({ code: ErrorCode.NotFound, message: 'Not found' }));
    createServerPorts.mockResolvedValue(
      createFakeServerPorts({ backendApi: { transactions: { remove } } }),
    );

    expect(await __actionKey__({ id: 'transaction-1' })).toMatchObject({ code: 'NOT_FOUND' });
    expect(remove).toHaveBeenCalledExactlyOnceWith('transaction-1');
  });
});
```

## `packages/features/src/__slice__/ui/__component__/use-__action__.ts`

```ts
import { useState, useTransition } from 'react';

import type { __Action__Action, __Action__Input } from '../../api/create-__action__-action';

interface Use__Action__Params {
  __verb__Action: __Action__Action;
  input: __Action__Input;
}

interface Use__Action__Result {
  isPending: boolean;
  errorCode: string | null;
  handleClick: () => void;
}

export const use__Action__ = ({
  __verb__Action,
  input,
}: Use__Action__Params): Use__Action__Result => {
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const handleClick = (): void => {
    startTransition(async () => {
      const result = await __verb__Action(input);

      setErrorCode(result.status === 'error' ? result.code : null);
    });
  };

  return { isPending, errorCode, handleClick };
};
```

## `packages/features/src/__slice__/ui/__Component__.tsx`

```tsx
'use client';

import type { FC } from 'react';

import { useTranslations } from 'next-intl';

import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import { ActionErrorMessage } from '@supertool/entities/src/session/ui/ActionErrorMessage';
import { Alert, AlertDescription } from '@supertool/ui/src/alert/Alert';
import { Button } from '@supertool/ui/src/button/Button';

import type { __Action__Action } from '../api/create-__action__-action';

import { checkCan__Action__ } from '../model/check-can-__action__';
import { use__Action__ } from './__component__/use-__action__';

interface Props {
  __verb__Action: __Action__Action;
  id: string;
}

export const __Component__: FC<Props> = ({ __verb__Action, id }) => {
  const translate = useTranslations(I18N_NAMESPACE.__sliceKey__);
  const translateError = useTranslations(`${I18N_NAMESPACE.__sliceKey__}.errors`);
  const { isPending, errorCode, handleClick } = use__Action__({
    __verb__Action,
    input: { id },
  });

  return (
    <div>
      <Button disabled={isPending || !checkCan__Action__({ id })} onClick={handleClick}>
        {translate('trigger')}
      </Button>
      {errorCode !== null && (
        <Alert variant="destructive">
          <AlertDescription>
            <ActionErrorMessage code={errorCode} translateError={translateError} />
          </AlertDescription>
        </Alert>
      )}
    </div>
  );
};
```

## `packages/features/src/__slice__/ui/__Component__.test.tsx`

```tsx
import type { ComponentProps } from 'react';

import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { __Action__Action } from '../api/create-__action__-action';

import { __Component__ } from './__Component__';

vi.mock('@supertool/lib/src/i18n-navigation/navigation', () => ({
  Link: ({ children, ...props }: ComponentProps<'a'>) => <a {...props}>{children}</a>,
}));

const MESSAGES = {
  __sliceKey__: {
    trigger: 'Run',
    errors: { NOT_FOUND: 'It no longer exists.', UNKNOWN: 'Something went wrong.' },
  },
};

const __verb__Action = vi.fn<__Action__Action>();

const renderAndClick = (): void => {
  render(
    <NextIntlClientProvider locale="en" messages={MESSAGES}>
      <__Component__ __verb__Action={__verb__Action} id="transaction-1" />
    </NextIntlClientProvider>,
  );
  fireEvent.click(screen.getByRole('button', { name: 'Run' }));
};

describe('__Component__', () => {
  afterEach(() => {
    __verb__Action.mockReset();
  });

  it('hands the input to the action', async () => {
    __verb__Action.mockResolvedValue({ status: 'success' });
    renderAndClick();

    await waitFor(() => {
      expect(__verb__Action).toHaveBeenCalledExactlyOnceWith({ id: 'transaction-1' });
    });
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('shows the message of the error code', async () => {
    __verb__Action.mockResolvedValue({ status: 'error', code: 'NOT_FOUND' });
    renderAndClick();

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toBe('It no longer exists.');
  });
});
```

## `apps/money-tracker/messages/en/__slice__.json`

```json
{
  "trigger": "Run",
  "errors": {
    "NOT_FOUND": "It no longer exists.",
    "UNKNOWN": "Something went wrong. Please try again."
  }
}
```

## `apps/money-tracker/messages/uk/__slice__.json`

```json
{
  "trigger": "Виконати",
  "errors": {
    "NOT_FOUND": "Цього запису вже немає.",
    "UNKNOWN": "Щось пішло не так. Спробуйте ще раз."
  }
}
```
