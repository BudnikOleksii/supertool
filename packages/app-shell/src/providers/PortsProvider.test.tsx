import { renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { usePorts } from '@supertool/lib/src/ports-context/ports-context';

import { PortsProvider } from './PortsProvider';

describe('PortsProvider', () => {
  it('gives every render and every mount the same client ports', () => {
    const { result, rerender } = renderHook(() => usePorts(), { wrapper: PortsProvider });
    const firstPorts = result.current;

    rerender();

    const { result: secondMount } = renderHook(() => usePorts(), { wrapper: PortsProvider });

    expect(result.current).toBe(firstPorts);
    expect(secondMount.current).toBe(firstPorts);
  });
});
