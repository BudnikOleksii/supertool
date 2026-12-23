import type { INestApplication } from '@nestjs/common';
import type { Pool } from 'pg';
import type { StartedTestContainer } from 'testcontainers';

import { EventEmitter } from 'node:events';
import { describe, expect, it, vi } from 'vitest';

import { stopIntegrationApp } from './integration-app.js';

const APP_ERROR = new Error('app close failed');
const POOL_ERROR = new Error('pool end failed');
const CONTAINER_ERROR = new Error('container stop failed');
const CLIENT_COUNT = 2;

const buildPool = (end: () => Promise<void>, totalCount = 0): Pool =>
  Object.assign(new EventEmitter(), { end, totalCount }) as unknown as Pool;

const flushPromises = (): Promise<void> =>
  new Promise((resolve) => {
    setImmediate(resolve);
  });

const buildFixture = () => {
  const callList: string[] = [];
  const recordCall = (name: string) =>
    vi.fn(async (): Promise<void> => {
      callList.push(name);
    });

  const closeApp = recordCall('app');
  const endFirstPool = recordCall('first pool');
  const endSecondPool = recordCall('second pool');
  const stopContainer = recordCall('container');

  return {
    callList,
    closeApp,
    endFirstPool,
    endSecondPool,
    stopContainer,
    options: {
      app: { close: closeApp } as unknown as INestApplication,
      container: { stop: stopContainer } as unknown as StartedTestContainer,
      poolList: [buildPool(endFirstPool), undefined, buildPool(endSecondPool)],
    },
  };
};

describe('stopIntegrationApp', () => {
  it('ends the pools and stops the container when the app fails to close', async () => {
    const fixture = buildFixture();
    fixture.closeApp.mockRejectedValue(APP_ERROR);

    await expect(stopIntegrationApp(fixture.options)).rejects.toBe(APP_ERROR);

    expect(fixture.callList).toEqual(['first pool', 'second pool', 'container']);
  });

  it('ends the other pools and stops the container when a pool fails to end', async () => {
    const fixture = buildFixture();
    fixture.endFirstPool.mockRejectedValue(POOL_ERROR);

    await expect(stopIntegrationApp(fixture.options)).rejects.toBe(POOL_ERROR);

    expect(fixture.callList).toEqual(['app', 'second pool', 'container']);
  });

  it('surfaces the first error when every step fails', async () => {
    const fixture = buildFixture();
    fixture.closeApp.mockRejectedValue(APP_ERROR);
    fixture.endFirstPool.mockRejectedValue(POOL_ERROR);
    fixture.stopContainer.mockRejectedValue(CONTAINER_ERROR);

    await expect(stopIntegrationApp(fixture.options)).rejects.toBe(APP_ERROR);
  });

  it('closes the app, then the pools, then the container when nothing fails', async () => {
    const fixture = buildFixture();

    await expect(stopIntegrationApp(fixture.options)).resolves.toBeUndefined();

    expect(fixture.callList).toEqual(['app', 'first pool', 'second pool', 'container']);
  });

  it('stops the container only after the last client of a pool is closed', async () => {
    const { callList, endFirstPool, options } = buildFixture();
    const pool = buildPool(endFirstPool, CLIENT_COUNT);
    const stopped = stopIntegrationApp({ container: options.container, poolList: [pool] });

    await flushPromises();
    pool.emit('remove');
    await flushPromises();
    expect(callList).toEqual(['first pool']);

    pool.emit('remove');
    await stopped;
    expect(callList).toEqual(['first pool', 'container']);
  });
});
