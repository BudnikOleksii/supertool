import type { FC, PropsWithChildren } from 'react';

import { renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { PortsContext } from '@supertool/lib/src/ports-context/ports-context';
import { createFakeClientPorts } from '@supertool/port-fakes/src/create-fake-client-ports';

import { useRenderErrorReport } from './use-render-error-report';

const report = vi.fn();

const PORTS = createFakeClientPorts({ errorReporter: { report } });

const PortsWrapper: FC<PropsWithChildren> = ({ children }) => (
  <PortsContext value={PORTS}>{children}</PortsContext>
);

describe('useRenderErrorReport', () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it('reports an error once, and again only when another one is thrown', () => {
    const firstError = new Error('malformed date');
    const secondError = new Error('malformed amount');
    const { rerender } = renderHook(
      ({ error }: { error: unknown }) => {
        useRenderErrorReport(error);
      },
      { initialProps: { error: firstError }, wrapper: PortsWrapper },
    );

    rerender({ error: firstError });
    rerender({ error: secondError });

    expect(report.mock.calls).toEqual([
      [firstError, { scope: 'render' }],
      [secondError, { scope: 'render' }],
    ]);
  });

  it('adds the digest, which leads to the error in the log of the server', () => {
    const error = Object.assign(new Error('An error occurred in the render'), { digest: '42' });
    renderHook(
      () => {
        useRenderErrorReport(error);
      },
      { wrapper: PortsWrapper },
    );

    expect(report).toHaveBeenCalledExactlyOnceWith(error, { scope: 'render', digest: '42' });
  });

  it.each(['a string', null])('reports %j, which is not an Error', (error) => {
    renderHook(
      () => {
        useRenderErrorReport(error);
      },
      { wrapper: PortsWrapper },
    );

    expect(report).toHaveBeenCalledExactlyOnceWith(error, { scope: 'render' });
  });
});
