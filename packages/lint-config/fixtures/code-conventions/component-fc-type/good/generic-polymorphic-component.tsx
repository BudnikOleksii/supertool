import type { ComponentPropsWithoutRef, ElementType } from 'react';

type TypographyProps<T extends ElementType> = ComponentPropsWithoutRef<T> & { as?: T };

export const Typography = <T extends ElementType = 'p'>({ as, ...rest }: TypographyProps<T>) => {
  const Component = as ?? 'p';

  return <Component {...rest} />;
};
