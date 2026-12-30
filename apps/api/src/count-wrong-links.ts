import { parseEnv } from './app/env.schema';
import { countWrongLinks } from './database/count-wrong-links';
import { buildFailureText } from './shared/errors/build-failure-text';

const EXIT_SUCCESS = 0;
const EXIT_FAILURE = 1;

const printWrongLinkCounts = async (): Promise<void> => {
  const env = parseEnv();
  const { otherTypeCount, otherParentCount, unprovenCount } = await countWrongLinks({
    databaseUrl: env.DATABASE_URL,
  });

  process.stdout.write(
    [
      `Linked to a category of the other type: ${otherTypeCount}`,
      `Linked to a subcategory of another parent: ${otherParentCount}`,
      `Imported into a subcategory, but the import key proves no parent: ${unprovenCount}`,
      '',
    ].join('\n'),
  );
};

printWrongLinkCounts()
  .then(() => {
    process.exit(EXIT_SUCCESS);
  })
  .catch((error: unknown) => {
    process.stderr.write(`${buildFailureText(error)}\n`);
    process.exit(EXIT_FAILURE);
  });
