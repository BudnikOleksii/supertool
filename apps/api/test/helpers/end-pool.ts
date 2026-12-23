import type { Pool } from 'pg';

export const POOL_CLOSE_TIMEOUT_MS = 5000;

const trackOpenClients = (pool: Pool) => {
  let openClientCount = pool.totalCount;
  let handleAllClosed: (() => void) | undefined = undefined;

  const countClosedClient = (): void => {
    openClientCount -= 1;
    if (openClientCount === 0) {
      handleAllClosed?.();
    }
  };
  pool.on('remove', countClosedClient);

  return {
    waitUntilClosed: (): Promise<void> =>
      new Promise((resolve, reject) => {
        if (openClientCount <= 0) {
          resolve();
          return;
        }
        const timeout = setTimeout(() => {
          reject(
            new Error(
              `the pool still has ${openClientCount} open connection(s) ${POOL_CLOSE_TIMEOUT_MS} ms after its end`,
            ),
          );
        }, POOL_CLOSE_TIMEOUT_MS);
        handleAllClosed = () => {
          clearTimeout(timeout);
          resolve();
        };
      }),
    stopTracking: (): void => {
      pool.removeListener('remove', countClosedClient);
    },
  };
};

export const endPool = async (pool: Pool): Promise<void> => {
  const { waitUntilClosed, stopTracking } = trackOpenClients(pool);
  try {
    await pool.end();
    await waitUntilClosed();
  } finally {
    stopTracking();
  }
};
