'use client';

import type { FC, PropsWithChildren } from 'react';

import { PortsContext } from '@supertool/lib/src/ports-context/ports-context';

import { createClientPorts } from '../composition/create-client-ports';

const CLIENT_PORTS = createClientPorts();

export const PortsProvider: FC<PropsWithChildren> = ({ children }) => (
  <PortsContext value={CLIENT_PORTS}>{children}</PortsContext>
);
