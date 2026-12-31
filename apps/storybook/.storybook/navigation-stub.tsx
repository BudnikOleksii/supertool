import type { ComponentProps, FC } from 'react';

import { fn } from 'storybook/test';

const ROUTER = { push: fn(), replace: fn(), refresh: fn() };

export const Link: FC<ComponentProps<'a'>> = ({ children, ...props }) => (
  <a {...props}>{children}</a>
);

export const useRouter = (): typeof ROUTER => ROUTER;
