import type { ComponentProps, FC } from 'react';

export const TestLink: FC<Pick<ComponentProps<'a'>, 'children' | 'href'>> = ({
  href,
  children,
}) => <a href={href}>{children}</a>;
