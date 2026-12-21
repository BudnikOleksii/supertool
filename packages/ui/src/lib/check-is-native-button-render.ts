import type { ReactElement } from 'react';

const NATIVE_BUTTON_TAG = 'button';

export const checkIsNativeButtonRender = (render: ReactElement | undefined): boolean =>
  render === undefined || typeof render.type !== 'string' || render.type === NATIVE_BUTTON_TAG;
