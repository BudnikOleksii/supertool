import type { ComponentProps, FC } from 'react';

interface Props extends Omit<ComponentProps<'a'>, 'href'> {
  href: string | { pathname: string; query: Record<string, string> };
}

export const TestLink: FC<Props> = ({ href, ...props }) => (
  <a
    {...props}
    href={
      typeof href === 'string'
        ? href
        : `${href.pathname}?${new URLSearchParams(href.query).toString()}`
    }
  />
);
