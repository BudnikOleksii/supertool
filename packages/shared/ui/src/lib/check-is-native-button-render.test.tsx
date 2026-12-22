import { describe, expect, it } from 'vitest';

import { Button } from '../components/atoms/button/Button';
import { checkIsNativeButtonRender } from './check-is-native-button-render';

describe('checkIsNativeButtonRender', () => {
  it('treats the default element as a native button', () => {
    expect(checkIsNativeButtonRender(undefined)).toBe(true);
  });

  it('treats a <button> child as a native button', () => {
    expect(checkIsNativeButtonRender(<button type="button">Open</button>)).toBe(true);
  });

  it('treats a component child as a native button', () => {
    expect(checkIsNativeButtonRender(<Button>Open</Button>)).toBe(true);
  });

  it('treats any other intrinsic child as not a native button', () => {
    expect(checkIsNativeButtonRender(<a href="/settings">Open</a>)).toBe(false);
  });
});
