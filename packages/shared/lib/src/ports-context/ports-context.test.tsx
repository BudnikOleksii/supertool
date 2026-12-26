import type { FC, PropsWithChildren } from 'react';

import { renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import type { ClientPorts } from '@supertool/core/src/ports/registry';

import { PortsContext, usePorts } from './ports-context';

const PORTS: ClientPorts = {
  auth: { signIn: vi.fn(), signUp: vi.fn(), changePassword: vi.fn(), signOut: vi.fn() },
  errorReporter: { report: vi.fn() },
};

const PortsWrapper: FC<PropsWithChildren> = ({ children }) => (
  <PortsContext value={PORTS}>{children}</PortsContext>
);

describe('usePorts', () => {
  it('returns the ports of the provider', () => {
    expect(renderHook(() => usePorts(), { wrapper: PortsWrapper }).result.current).toBe(PORTS);
  });

  it('throws a named error when no provider is mounted', () => {
    expect(() => renderHook(() => usePorts())).toThrow(
      'PortsContext is read outside its provider.',
    );
  });
});
