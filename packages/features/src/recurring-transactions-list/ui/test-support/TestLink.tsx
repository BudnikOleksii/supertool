import type { ComponentProps, FC } from 'react';

interface Props extends Pick<ComponentProps<'a'>, 'aria-label' | 'children'> {
  href: { pathname: string; query: Record<string, string> };
}

export const TestLink: FC<Props> = ({ href, ...props }) => (
  <a {...props} href={`${href.pathname}?${new URLSearchParams(href.query).toString()}`} />
);
