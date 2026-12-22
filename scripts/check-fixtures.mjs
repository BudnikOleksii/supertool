import { exit } from 'node:process';

import { main } from '../packages/lint-config/contour/fixture-harness.mjs';

exit(await main());
