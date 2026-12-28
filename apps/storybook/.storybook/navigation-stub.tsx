import type { ComponentProps, FC } from 'react';

export const Link: FC<ComponentProps<'a'>> = ({ children, ...props }) => (
  <a {...props}>{children}</a>
);
