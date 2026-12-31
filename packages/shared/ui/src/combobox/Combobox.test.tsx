import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { createRef } from 'react';
import { beforeAll, describe, expect, it, vi } from 'vitest';

import type { ComboboxProps } from './Combobox';

import { Combobox } from './Combobox';

const OPTION_LIST = [
  { value: 'en', label: 'English' },
  { value: 'uk', label: 'Ukrainian' },
  { value: 'de', label: 'German' },
];

beforeAll(() => {
  globalThis.HTMLElement.prototype.scrollIntoView = () => {};
  globalThis.HTMLElement.prototype.hasPointerCapture = () => false;
  globalThis.HTMLElement.prototype.releasePointerCapture = () => {};
});

const getSearchInput = (): HTMLElement =>
  screen.getByLabelText('Search options', { selector: 'input' });

const getHighlightedLabel = (): string | null => {
  const optionId = getSearchInput().getAttribute('aria-activedescendant');

  return optionId === null
    ? null
    : (screen.getAllByRole('option').find(({ id }) => id === optionId)?.textContent ?? null);
};

const openList = (): HTMLElement => {
  render(
    <Combobox optionList={OPTION_LIST} searchLabel="Search options" onValueChange={vi.fn()} />,
  );
  fireEvent.click(screen.getByRole('combobox'));

  return getSearchInput();
};

const pressOutside = () => {
  fireEvent.pointerDown(document.body);
  fireEvent.mouseDown(document.body);
  fireEvent.pointerUp(document.body);
  fireEvent.mouseUp(document.body);
  fireEvent.click(document.body);
};

const renderCombobox = (props: Partial<ComboboxProps> = {}) => {
  const onValueChange = vi.fn();
  render(
    <Combobox
      optionList={OPTION_LIST}
      searchLabel="Search options"
      onValueChange={onValueChange}
      {...props}
    />,
  );
  const trigger = screen.getByRole('combobox');
  act(() => {
    trigger.focus();
  });

  return { onValueChange, trigger };
};

const waitForClosedList = async (): Promise<void> => {
  await waitFor(() => {
    expect(screen.queryByRole('listbox')).toBeNull();
  });
};

const waitForFocus = async (getElement: () => HTMLElement): Promise<void> => {
  await waitFor(() => {
    expect(document.activeElement).toBe(getElement());
  });
};

const closeByOutsidePress = async (trigger: HTMLElement): Promise<void> => {
  fireEvent.click(trigger);
  await waitForFocus(getSearchInput);
  pressOutside();
  await waitForClosedList();
  act(() => {
    trigger.focus();
  });
};

describe('the description of an option', () => {
  it('shows the description of an option, but searches only in the label', () => {
    renderCombobox({
      optionList: [
        { value: 'soup', label: 'Soup', description: '125 kcal' },
        { value: 'rice', label: 'Rice' },
      ],
    });
    fireEvent.click(screen.getByRole('combobox'));
    expect(screen.getAllByRole('option').map(({ textContent }) => textContent)).toEqual([
      'Soup 125 kcal',
      'Rice',
    ]);

    fireEvent.change(getSearchInput(), { target: { value: 'kcal' } });
    expect(screen.queryByRole('option')).toBeNull();
  });
});

describe('Combobox', () => {
  it('renders a closed trigger showing the placeholder', () => {
    render(
      <Combobox optionList={OPTION_LIST} placeholder="Pick a language" onValueChange={vi.fn()} />,
    );

    const trigger = screen.getByRole('combobox');

    expect(trigger.getAttribute('aria-expanded')).toBe('false');
    expect(trigger.textContent).toContain('Pick a language');
  });

  it('filters the options by the search query when open', () => {
    render(
      <Combobox optionList={OPTION_LIST} searchLabel="Search options" onValueChange={vi.fn()} />,
    );

    fireEvent.click(screen.getByRole('combobox'));
    fireEvent.change(getSearchInput(), {
      target: { value: 'Eng' },
    });

    screen.getByRole('option', { name: 'English' });
    expect(screen.queryByRole('option', { name: 'Ukrainian' })).toBeNull();
  });

  it('selects an option on click and notifies the consumer', () => {
    const onValueChange = vi.fn();
    render(
      <Combobox
        optionList={OPTION_LIST}
        searchLabel="Search options"
        onValueChange={onValueChange}
      />,
    );

    fireEvent.click(screen.getByRole('combobox'));
    fireEvent.click(screen.getByRole('option', { name: 'Ukrainian' }));

    expect(onValueChange).toHaveBeenCalledWith('uk');
  });

  it('ignores arrow navigation when the filtered list is empty', () => {
    const onValueChange = vi.fn();
    render(
      <Combobox
        optionList={OPTION_LIST}
        searchLabel="Search options"
        onValueChange={onValueChange}
      />,
    );

    fireEvent.click(screen.getByRole('combobox'));
    const input = getSearchInput();
    fireEvent.change(input, { target: { value: 'zzz' } });
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    fireEvent.keyDown(input, { key: 'Enter' });

    expect(screen.queryByRole('option')).toBeNull();
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it('supports keyboard navigation and selection', () => {
    const onValueChange = vi.fn();
    render(
      <Combobox
        optionList={OPTION_LIST}
        searchLabel="Search options"
        onValueChange={onValueChange}
      />,
    );

    fireEvent.click(screen.getByRole('combobox'));
    const input = getSearchInput();
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    fireEvent.keyDown(input, { key: 'Enter' });

    expect(onValueChange).toHaveBeenCalledWith('en');
  });

  it('opens a labelled popup and focuses the search input', async () => {
    render(
      <Combobox optionList={OPTION_LIST} searchLabel="Search options" onValueChange={vi.fn()} />,
    );

    fireEvent.click(screen.getByRole('combobox'));

    const input = getSearchInput();
    const listbox = screen.getByRole('listbox');
    expect(input.getAttribute('aria-controls')).toBe(listbox.id);
    expect(screen.getByRole('combobox', { name: 'Search...' }).getAttribute('aria-controls')).toBe(
      listbox.id,
    );
    expect(screen.getByRole('dialog').getAttribute('data-slot')).toBe('combobox-content');
    await waitFor(() => {
      expect(document.activeElement).toBe(input);
    });
  });

  it('closes on Escape and returns focus to the trigger', async () => {
    render(
      <Combobox optionList={OPTION_LIST} searchLabel="Search options" onValueChange={vi.fn()} />,
    );

    const trigger = screen.getByRole('combobox');
    act(() => {
      trigger.focus();
    });
    fireEvent.click(trigger);
    fireEvent.keyDown(getSearchInput(), {
      key: 'Escape',
    });

    await waitFor(() => {
      expect(screen.queryByRole('listbox')).toBeNull();
    });
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
    await waitFor(() => {
      expect(document.activeElement).toBe(trigger);
    });
  });

  it('does not open when disabled', () => {
    render(<Combobox optionList={OPTION_LIST} disabled onValueChange={vi.fn()} />);

    fireEvent.click(screen.getByRole('combobox'));

    expect(screen.queryByRole('listbox')).toBeNull();
  });

  it('keeps Tab inside the open popup', () => {
    render(
      <Combobox optionList={OPTION_LIST} searchLabel="Search options" onValueChange={vi.fn()} />,
    );

    fireEvent.click(screen.getByRole('combobox'));
    const isNotPrevented = fireEvent.keyDown(getSearchInput(), { key: 'Tab' });

    expect(isNotPrevented).toBe(false);
    screen.getByRole('listbox');
  });

  it('closes on an outside press without moving focus back to the trigger', async () => {
    render(
      <Combobox optionList={OPTION_LIST} searchLabel="Search options" onValueChange={vi.fn()} />,
    );

    const trigger = screen.getByRole('combobox');
    fireEvent.click(trigger);
    await waitFor(() => {
      expect(document.activeElement?.getAttribute('aria-label')).toBe('Search options');
    });
    pressOutside();

    await waitFor(() => {
      expect(screen.queryByRole('listbox')).toBeNull();
    });
    expect(document.activeElement === trigger).toBe(false);
  });
});

describe('Combobox popup', () => {
  it('names the open popup after the search label', () => {
    render(
      <Combobox optionList={OPTION_LIST} searchLabel="Search options" onValueChange={vi.fn()} />,
    );

    fireEvent.click(screen.getByRole('combobox'));

    screen.getByRole('dialog', { name: 'Search options' });
  });
});

describe('Combobox keys in the open list', () => {
  it.each([
    ['ArrowUp goes from the first option to the last one', ['Home', 'ArrowUp'], 'German'],
    ['ArrowDown goes from the last option to the first one', ['End', 'ArrowDown'], 'English'],
    ['Home goes to the first option', ['End', 'Home'], 'English'],
    ['End goes to the last option', ['End'], 'German'],
  ])('%s', (_name, keyList, expectedLabel) => {
    const input = openList();

    for (const key of keyList) {
      fireEvent.keyDown(input, { key });
    }

    expect(getHighlightedLabel()).toBe(expectedLabel);
  });

  it('removes the highlight when the user types', () => {
    const input = openList();
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    expect(getHighlightedLabel()).toBe('English');

    fireEvent.change(input, { target: { value: 'n' } });

    expect(getHighlightedLabel()).toBeNull();
  });

  it('returns the focus to the trigger after Enter has picked an option', async () => {
    const input = openList();
    await waitFor(() => {
      expect(document.activeElement).toBe(input);
    });
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    fireEvent.keyDown(input, { key: 'Enter' });

    await waitFor(() => {
      expect(document.activeElement).toBe(screen.getByRole('combobox'));
    });
  });
});

describe('Combobox with a value outside the options', () => {
  it('shows the unknown text and not the placeholder', () => {
    render(
      <Combobox
        optionList={OPTION_LIST}
        value="fr"
        placeholder="Pick a language"
        unknownValueLabel="Unknown language"
        onValueChange={vi.fn()}
      />,
    );

    const trigger = screen.getByRole('combobox', { name: 'Unknown language' });

    expect(trigger.textContent).toContain('Unknown language');
    expect(trigger.textContent).not.toContain('Pick a language');
    expect(trigger.hasAttribute('data-unknown')).toBe(true);
  });

  it.each([
    ['an empty value', { value: '' }],
    ['no value', {}],
  ])('shows the placeholder for %s', (_name, props) => {
    render(
      <Combobox
        optionList={OPTION_LIST}
        placeholder="Pick a language"
        unknownValueLabel="Unknown language"
        {...props}
      />,
    );

    const trigger = screen.getByRole('combobox', { name: 'Pick a language' });

    expect(trigger.textContent).not.toContain('Unknown language');
    expect(trigger.hasAttribute('data-unknown')).toBe(false);
  });

  it('does not mark an option as chosen', () => {
    const { trigger } = renderCombobox({ value: 'fr' });

    fireEvent.click(trigger);

    expect(
      screen.getAllByRole('option').map((option) => option.getAttribute('aria-selected')),
    ).toEqual(['false', 'false', 'false']);
  });

  it('keeps the value when the list is opened and closed', async () => {
    const { onValueChange, trigger } = renderCombobox({ value: 'fr' });

    fireEvent.click(trigger);
    fireEvent.keyDown(getSearchInput(), { key: 'Escape' });
    await waitForClosedList();

    expect(onValueChange).not.toHaveBeenCalled();
    screen.getByRole('combobox', { name: 'Unknown value' });
  });

  it('reports the option that the user picks', () => {
    const { onValueChange, trigger } = renderCombobox({ value: 'fr' });

    fireEvent.click(trigger);
    fireEvent.click(screen.getByRole('option', { name: 'German' }));

    expect(onValueChange).toHaveBeenCalledExactlyOnceWith('de');
  });
});

describe('Combobox roles', () => {
  it('has one combobox, the trigger, while it is closed and while it is open', () => {
    render(
      <Combobox
        optionList={OPTION_LIST}
        value="uk"
        searchLabel="Search options"
        onValueChange={vi.fn()}
      />,
    );
    const trigger = screen.getByRole('combobox', { name: 'Ukrainian' });
    expect(trigger.getAttribute('aria-expanded')).toBe('false');

    fireEvent.click(trigger);

    expect(screen.getAllByRole('combobox')).toEqual([trigger]);
    expect(trigger.getAttribute('aria-label')).toBe('Ukrainian');
    expect(trigger.getAttribute('aria-expanded')).toBe('true');
  });

  it('gives the search input the role searchbox and the link to the highlighted option', () => {
    render(
      <Combobox optionList={OPTION_LIST} searchLabel="Search options" onValueChange={vi.fn()} />,
    );
    fireEvent.click(screen.getByRole('combobox'));

    const input = screen.getByRole('searchbox', { name: 'Search options' });
    fireEvent.keyDown(input, { key: 'ArrowDown' });

    expect(input.getAttribute('aria-controls')).toBe(screen.getByRole('listbox').id);
    expect(input.getAttribute('aria-autocomplete')).toBe('list');
    expect(input.getAttribute('aria-activedescendant')).toBe(
      screen.getByRole('option', { name: 'English' }).id,
    );
    expect(input.hasAttribute('aria-expanded')).toBe(false);
  });
});

describe('Combobox opened from the keyboard', () => {
  const OPENING_KEY_LIST = ['ArrowDown', 'Enter', ' '];

  describe.each(OPENING_KEY_LIST)('with the key "%s"', (key) => {
    it.each([
      ['the chosen option', 'uk', 'Ukrainian'],
      ['the first option when nothing is chosen', '', 'English'],
      ['the first option when the value is unknown', 'fr', 'English'],
    ])('highlights %s', (_name, value, expectedLabel) => {
      const { onValueChange, trigger } = renderCombobox({ value });

      const isNotPrevented = fireEvent.keyDown(trigger, { key });

      expect(isNotPrevented).toBe(false);
      expect(getHighlightedLabel()).toBe(expectedLabel);
      expect(onValueChange).not.toHaveBeenCalled();
    });

    it('highlights nothing in an empty list', () => {
      const { trigger } = renderCombobox({ optionList: [] });

      fireEvent.keyDown(trigger, { key });

      expect(getSearchInput().hasAttribute('aria-activedescendant')).toBe(false);
    });

    it('does not open a disabled control', () => {
      const { trigger } = renderCombobox({ disabled: true });

      fireEvent.keyDown(trigger, { key });

      expect(screen.queryByRole('listbox')).toBeNull();
    });
  });

  it('highlights nothing after a click', () => {
    const { trigger } = renderCombobox({ value: 'uk' });

    fireEvent.click(trigger);

    expect(getHighlightedLabel()).toBeNull();
  });

  it('forgets the highlight and the search when it closes on Escape', async () => {
    const { trigger } = renderCombobox({ value: 'uk' });
    fireEvent.keyDown(trigger, { key: 'ArrowDown' });
    fireEvent.change(getSearchInput(), { target: { value: 'n' } });
    fireEvent.keyDown(getSearchInput(), { key: 'ArrowDown' });
    expect(getHighlightedLabel()).toBe('English');
    fireEvent.keyDown(getSearchInput(), { key: 'Escape' });
    await waitForClosedList();

    fireEvent.click(trigger);

    expect(getHighlightedLabel()).toBeNull();
    expect(getSearchInput()).toHaveProperty('value', '');
  });

  it.each(['Enter', 'Escape'])(
    'returns the focus to the trigger on %s, also after an earlier outside press',
    async (closingKey) => {
      const { trigger } = renderCombobox();
      await closeByOutsidePress(trigger);

      fireEvent.keyDown(trigger, { key: 'ArrowDown' });
      await waitForFocus(getSearchInput);
      fireEvent.keyDown(getSearchInput(), { key: closingKey });

      await waitForClosedList();
      await waitForFocus(() => trigger);
    },
  );

  it('ignores the repeats of the Enter that opened it', () => {
    const { onValueChange, trigger } = renderCombobox({ value: 'uk' });
    fireEvent.keyDown(trigger, { key: 'Enter' });

    const isNotPrevented = fireEvent.keyDown(getSearchInput(), { key: 'Enter', repeat: true });

    expect(isNotPrevented).toBe(false);
    screen.getByRole('listbox');
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it('picks with a new Enter after the one that opened it', () => {
    const { onValueChange, trigger } = renderCombobox({ value: 'uk' });
    fireEvent.keyDown(trigger, { key: 'Enter' });
    fireEvent.keyDown(getSearchInput(), { key: 'Enter', repeat: true });

    fireEvent.keyDown(getSearchInput(), { key: 'ArrowDown' });
    fireEvent.keyDown(getSearchInput(), { key: 'Enter' });
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith('de');
  });

  it('ignores the repeats of the Space that opened it, and lets the next Space be typed', () => {
    const { trigger } = renderCombobox();
    fireEvent.keyDown(trigger, { key: ' ' });
    const input = getSearchInput();

    expect(fireEvent.keyDown(input, { key: ' ', repeat: true })).toBe(false);
    expect(fireEvent.keyDown(input, { key: ' ' })).toBe(true);
    expect(fireEvent.keyDown(input, { key: ' ', repeat: true })).toBe(true);
  });
});

describe('Combobox as a field of a form', () => {
  it('gives its trigger to the ref, and a focus through it leaves the list closed', () => {
    const ref = createRef<HTMLButtonElement>();
    renderCombobox({ ref });
    const trigger = screen.getByRole('combobox');
    act(() => {
      trigger.blur();
      ref.current?.focus();
    });

    expect(document.activeElement).toBe(trigger);
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
    expect(screen.queryByRole('listbox')).toBeNull();
  });

  it.each([
    ['the chosen option', 'en', 'Language, English'],
    ['the placeholder', '', 'Language, Pick a language'],
    ['the unknown text', 'fr', 'Language, Unknown value'],
  ])('says the name of the field and %s', (_name, value, expectedName) => {
    renderCombobox({ fieldLabel: 'Language', placeholder: 'Pick a language', value });

    screen.getByRole('combobox', { name: expectedName });
  });

  it('is invalid and described by the element with the error id', () => {
    const { trigger } = renderCombobox({ error: true, errorId: 'language-error' });

    expect(trigger.getAttribute('aria-invalid')).toBe('true');
    expect(trigger.getAttribute('aria-describedby')).toBe('language-error');
  });

  it('changes only its look with an error and no error id', () => {
    renderCombobox({ error: true, value: 'en' });

    const trigger = screen.getByRole('combobox', { name: 'English' });
    expect(trigger.hasAttribute('aria-invalid')).toBe(false);
    expect(trigger.hasAttribute('aria-describedby')).toBe(false);
  });
});
