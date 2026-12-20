import { argv, exit } from 'node:process';

import { main } from '../packages/lint-config/contour/architecture-check.mjs';

exit(main(argv.slice(2)));
