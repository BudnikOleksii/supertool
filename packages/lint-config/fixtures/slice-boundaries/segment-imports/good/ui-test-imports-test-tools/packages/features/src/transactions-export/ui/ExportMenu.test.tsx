import { render } from '@testing-library/react';
import { expect, it } from 'vitest';

import { createFakeClientPorts } from '@supertool/port-fakes/src/create-fake-client-ports';

it('renders', () => {
  const ports = createFakeClientPorts();

  expect(render(<div>{Object.keys(ports).length}</div>).container).toBeDefined();
});
