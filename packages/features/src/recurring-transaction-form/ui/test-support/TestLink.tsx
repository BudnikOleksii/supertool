import type { ComponentProps, FC } from 'react';

interface Props extends Pick<ComponentProps<'a'>, 'children'> {
  href: string | { pathname: string; query: Record<string, string> };
}

export const TestLink: FC<Props> = ({ href, children }) => (
  <a
    href={
      typeof href === 'string'
        ? href
        : `${href.pathname}?${new URLSearchParams(href.query).toString()}`
    }
  >
    {children}
  </a>
);
