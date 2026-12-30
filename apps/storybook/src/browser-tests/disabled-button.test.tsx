import type { Root } from 'react-dom/client';

import '@supertool/ui/src/styles/index.scss';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it } from 'vitest';
import { commands } from 'vitest/browser';

import type { ButtonProps } from '@supertool/ui/src/button/Button';
import { Button } from '@supertool/ui/src/button/Button';

import { getRequiredElement } from '../get-required-element';

declare module 'vitest/browser' {
  interface BrowserCommands {
    hoverButton: (name: string) => Promise<void>;
    pressMouse: () => Promise<void>;
    releaseMouse: () => Promise<void>;
  }
}

type ButtonVariant = NonNullable<ButtonProps['variant']>;

type ShownProps = Pick<ButtonProps, 'variant' | 'disabled' | 'aria-disabled'>;

const BUTTON_NAME = 'Save';
const BUTTON_STYLE = { margin: 40, transition: 'none' };

const THEME_LIST = ['light', 'dark'];

const HOVER_BY_VARIANT: Record<ButtonVariant, boolean> = {
  primary: true,
  secondary: true,
  outline: true,
  ghost: true,
  destructive: true,
  link: false,
};

const checkIsVariant = (name: string): name is ButtonVariant => name in HOVER_BY_VARIANT;

const VARIANT_LIST = Object.keys(HOVER_BY_VARIANT).filter((name) => checkIsVariant(name));
const HOVER_VARIANT_LIST = VARIANT_LIST.filter((variant) => HOVER_BY_VARIANT[variant]);

const DISABLED_STATE_LIST = [
  { state: 'disabled', props: { disabled: true } },
  { state: 'aria-disabled', props: { 'aria-disabled': true } },
];

const mountedRootList: Root[] = [];

const renderButton = (theme: string, props: ShownProps): Element => {
  const container = document.createElement('div');
  const root = createRoot(container);

  document.documentElement.dataset.theme = theme;
  document.body.append(container);
  mountedRootList.push(root);
  flushSync(() => {
    root.render(
      <Button {...props} style={BUTTON_STYLE}>
        {BUTTON_NAME}
      </Button>,
    );
  });

  return getRequiredElement(container, 'button');
};

const getColors = (button: Element): string[] => {
  const { color, backgroundColor, borderColor } = getComputedStyle(button);

  return [color, backgroundColor, borderColor];
};

const waitForState = async (button: Element, selector: string): Promise<void> => {
  await expect.poll(() => button.matches(selector)).toBe(true);
};

const hover = async (button: Element): Promise<void> => {
  await commands.hoverButton(BUTTON_NAME);
  await waitForState(button, ':hover');
};

const press = async (button: Element): Promise<void> => {
  await commands.pressMouse();
  await waitForState(button, ':active');
};

afterEach(async () => {
  await commands.releaseMouse();

  mountedRootList.forEach((root) => {
    root.unmount();
  });
  mountedRootList.length = 0;
  document.body.replaceChildren();
});

describe.each(THEME_LIST)('a button in the %s theme', (theme) => {
  describe.each(DISABLED_STATE_LIST)('with the state $state', ({ props }) => {
    it.each(VARIANT_LIST)(
      'keeps its colours under the pointer and during a press as "%s"',
      async (variant) => {
        const button = renderButton(theme, { ...props, variant });
        const colorList = getColors(button);

        await hover(button);
        expect(getColors(button)).toEqual(colorList);

        await press(button);
        expect(getColors(button)).toEqual(colorList);
      },
    );
  });

  it.each(HOVER_VARIANT_LIST)(
    'changes its colours when it is enabled, as "%s"',
    async (variant) => {
      const button = renderButton(theme, { variant });
      const colorList = getColors(button);

      await hover(button);
      const hoverColorList = getColors(button);
      expect(hoverColorList).not.toEqual(colorList);

      await press(button);
      expect(getColors(button)).not.toEqual(colorList);
    },
  );
});
