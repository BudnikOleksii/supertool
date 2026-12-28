import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { RadioGroup, RadioGroupItem } from './RadioGroup';

const RADIO_ITEM_COUNT = 2;

describe('RadioGroup', () => {
  it('renders a radiogroup with each item as a radio button', () => {
    render(
      <RadioGroup defaultValue="income" aria-label="Type">
        <RadioGroupItem value="income">Income</RadioGroupItem>
        <RadioGroupItem value="expense">Expense</RadioGroupItem>
      </RadioGroup>,
    );

    const group = screen.getByRole('radiogroup', { name: 'Type' });
    const radioList = screen.getAllByRole('radio');

    expect(group.getAttribute('data-slot')).toBe('radio-group');
    expect(radioList).toHaveLength(RADIO_ITEM_COUNT);
    const [firstRadio] = radioList;

    expect(firstRadio?.tagName).toBe('BUTTON');
    expect(firstRadio?.getAttribute('data-slot')).toBe('radio-group-item');
  });

  it('selects an item on click', () => {
    render(
      <RadioGroup defaultValue="income">
        <RadioGroupItem value="income">Income</RadioGroupItem>
        <RadioGroupItem value="expense">Expense</RadioGroupItem>
      </RadioGroup>,
    );

    const income = screen.getByRole('radio', { name: 'Income' });
    const expense = screen.getByRole('radio', { name: 'Expense' });

    expect(income.hasAttribute('data-checked')).toBe(true);
    expect(expense.getAttribute('aria-checked')).toBe('false');
    fireEvent.click(expense);
    expect(expense.getAttribute('aria-checked')).toBe('true');
    expect(expense.hasAttribute('data-checked')).toBe(true);
    expect(income.hasAttribute('data-unchecked')).toBe(true);
  });

  it('reports the picked value when controlled', () => {
    const handleValueChange = vi.fn();
    render(
      <RadioGroup value="income" onValueChange={handleValueChange}>
        <RadioGroupItem value="income">Income</RadioGroupItem>
        <RadioGroupItem value="expense">Expense</RadioGroupItem>
      </RadioGroup>,
    );

    fireEvent.click(screen.getByRole('radio', { name: 'Expense' }));

    expect(handleValueChange).toHaveBeenCalledWith('expense');
    expect(screen.getByRole('radio', { name: 'Income' }).getAttribute('aria-checked')).toBe('true');
  });

  it('keeps every item unchecked for a null value', () => {
    render(
      <RadioGroup value={null}>
        <RadioGroupItem value="income">Income</RadioGroupItem>
        <RadioGroupItem value="expense">Expense</RadioGroupItem>
      </RadioGroup>,
    );

    for (const radio of screen.getAllByRole('radio')) {
      expect(radio.getAttribute('aria-checked')).toBe('false');
    }
  });

  it('ignores clicks on a disabled item', () => {
    const handleValueChange = vi.fn();
    render(
      <RadioGroup defaultValue="income" onValueChange={handleValueChange}>
        <RadioGroupItem value="income">Income</RadioGroupItem>
        <RadioGroupItem value="expense" disabled>
          Expense
        </RadioGroupItem>
      </RadioGroup>,
    );
    const expense = screen.getByRole('radio', { name: 'Expense' });

    fireEvent.click(expense);

    expect(handleValueChange).not.toHaveBeenCalled();
    expect(expense.hasAttribute('data-disabled')).toBe(true);
  });

  it('sets aria-orientation from the orientation prop', () => {
    render(
      <RadioGroup orientation="vertical" aria-label="Type">
        <RadioGroupItem value="income">Income</RadioGroupItem>
      </RadioGroup>,
    );

    expect(screen.getByRole('radiogroup', { name: 'Type' }).getAttribute('aria-orientation')).toBe(
      'vertical',
    );
  });

  it('renders the child element as the item with asChild', () => {
    render(
      <RadioGroup>
        <RadioGroupItem value="income" asChild className="outer">
          <span className="inner">Income</span>
        </RadioGroupItem>
      </RadioGroup>,
    );
    const radio = screen.getByRole('radio', { name: 'Income' });

    expect(radio.tagName).toBe('SPAN');
    expect(radio.classList.contains('outer')).toBe(true);
    expect(radio.classList.contains('inner')).toBe(true);
  });

  it('starts without a choice and reports the first one', () => {
    const handleValueChange = vi.fn();
    render(
      <RadioGroup onValueChange={handleValueChange}>
        <RadioGroupItem value="income">Income</RadioGroupItem>
        <RadioGroupItem value="expense">Expense</RadioGroupItem>
      </RadioGroup>,
    );
    const income = screen.getByRole('radio', { name: 'Income' });
    const expense = screen.getByRole('radio', { name: 'Expense' });

    expect(income.getAttribute('aria-checked')).toBe('false');
    expect(expense.getAttribute('aria-checked')).toBe('false');
    fireEvent.click(expense);

    expect(expense.getAttribute('aria-checked')).toBe('true');
    expect(income.getAttribute('aria-checked')).toBe('false');
    expect(handleValueChange.mock.calls).toEqual([['expense']]);
  });

  it('ignores clicks when the whole group is disabled', () => {
    const handleValueChange = vi.fn();
    render(
      <RadioGroup
        defaultValue="income"
        disabled
        aria-label="Type"
        onValueChange={handleValueChange}
      >
        <RadioGroupItem value="income">Income</RadioGroupItem>
        <RadioGroupItem value="expense">Expense</RadioGroupItem>
      </RadioGroup>,
    );
    const expense = screen.getByRole('radio', { name: 'Expense' });

    expect(screen.getByRole('radiogroup', { name: 'Type' }).getAttribute('aria-disabled')).toBe(
      'true',
    );

    for (const radio of screen.getAllByRole('radio')) {
      expect(radio.hasAttribute('disabled')).toBe(true);
    }

    fireEvent.click(expense);

    expect(expense.getAttribute('aria-checked')).toBe('false');
    expect(screen.getByRole('radio', { name: 'Income' }).getAttribute('aria-checked')).toBe('true');
    expect(handleValueChange).not.toHaveBeenCalled();
  });
});
