import { createStrictContext } from '@supertool/lib/src/strict-context/create-strict-context';

export const [ScreenContext, useScreen] = createStrictContext<boolean>('ScreenContext');
