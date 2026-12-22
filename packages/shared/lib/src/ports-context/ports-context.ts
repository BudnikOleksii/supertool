import type { ClientPorts } from '@supertool/core/src/ports/registry';

import { createStrictContext } from '../strict-context/create-strict-context';

export const [PortsContext, usePorts] = createStrictContext<ClientPorts>('PortsContext');
