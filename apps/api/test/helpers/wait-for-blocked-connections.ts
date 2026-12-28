import type { Pool } from 'pg';

import { setTimeout as sleep } from 'node:timers/promises';

const POLL_INTERVAL_MS = 20;
const BLOCKED_DEADLINE_MS = 10_000;

const SELECT_BLOCKED_PIDS = `
  SELECT DISTINCT activity.pid
  FROM pg_locks lock
  JOIN pg_stat_activity activity ON activity.pid = lock.pid
  WHERE NOT lock.granted AND activity.datname = current_database()`;

interface WaitUntilOptions<Value> {
  description: string;
  deadlineMs: number;
  read: () => Promise<Value | undefined>;
}

export const waitUntilFound = async <Value>({
  description,
  deadlineMs,
  read,
}: WaitUntilOptions<Value>): Promise<Value> => {
  const deadline = Date.now() + deadlineMs;

  const poll = async (): Promise<Value> => {
    const value = await read();
    if (value !== undefined) {
      return value;
    }
    if (Date.now() > deadline) {
      throw new Error(`waited ${deadlineMs} ms for ${description}`);
    }
    await sleep(POLL_INTERVAL_MS);

    return poll();
  };

  return poll();
};

export const waitForBlockedConnections = async (
  pool: Pool,
  expectedCount: number,
): Promise<number[]> =>
  waitUntilFound({
    description: `${expectedCount} connection(s) that wait for a lock`,
    deadlineMs: BLOCKED_DEADLINE_MS,
    read: async () => {
      const { rows } = await pool.query<{ pid: number }>(SELECT_BLOCKED_PIDS);

      return rows.length === expectedCount ? rows.map(({ pid }) => pid) : undefined;
    },
  });
