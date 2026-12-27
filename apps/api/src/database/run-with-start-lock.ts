import { Client } from 'pg';

interface RunWithStartLockOptions<Result> {
  databaseUrl: string;
  run: () => Promise<Result>;
}

const watchConnection = (client: Client): { assertNotLost: () => void } => {
  let connectionError: Error | undefined = undefined;
  client.on('error', (error) => {
    connectionError ??= error;
  });

  return {
    assertNotLost: () => {
      if (connectionError !== undefined) {
        throw new Error('The connection that holds the start lock was lost', {
          cause: connectionError,
        });
      }
    },
  };
};

export const runWithStartLock = async <Result>({
  databaseUrl,
  run,
}: RunWithStartLockOptions<Result>): Promise<Result> => {
  const client = new Client({ connectionString: databaseUrl });
  const { assertNotLost } = watchConnection(client);

  try {
    await client.connect();
    await client.query(`SELECT pg_advisory_lock(hashtextextended('api-start', 0))`);
    const result = await run();
    assertNotLost();

    return result;
  } finally {
    await client.end();
  }
};
