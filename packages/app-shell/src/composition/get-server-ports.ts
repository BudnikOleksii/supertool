import 'server-only';
import { cache } from 'react';

import { createServerPorts } from './create-server-ports';

export const getServerPorts = cache(createServerPorts);
