import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import type { AccordionProps, AccordionTriggerProps } from './Accordion';

import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from './Accordion';

const FIRST_QUESTION = 'Is it accessible?';
const SECOND_QUESTION = 'Is it themeable?';
const ANSWER = 'Yes, it follows WAI-ARIA patterns.';

const renderAccordion = (props: AccordionProps) =>
  render(
    <Accordion {...props}>
      <AccordionItem value="item-1">
        <AccordionTrigger>{FIRST_QUESTION}</AccordionTrigger>
        <AccordionContent>{ANSWER}</AccordionContent>
      </AccordionItem>
      <AccordionItem value="item-2">
        <AccordionTrigger>{SECOND_QUESTION}</AccordionTrigger>
        <AccordionContent>Yes, through the design tokens.</AccordionContent>
      </AccordionItem>
    </Accordion>,
  );

const renderAccordionWithHeaderTag = (headerTag: NonNullable<AccordionTriggerProps['headerTag']>) =>
  render(
    <Accordion type="single">
      <AccordionItem value="item-1">
        <AccordionTrigger headerTag={headerTag}>{FIRST_QUESTION}</AccordionTrigger>
        <AccordionContent>{ANSWER}</AccordionContent>
      </AccordionItem>
    </Accordion>,
  );

const getTrigger = (name: string) => screen.getByRole('button', { name });

describe('Accordion', () => {
  it('renders the triggers collapsed by default inside headings', () => {
    renderAccordion({ type: 'single', collapsible: true });

    const trigger = getTrigger(FIRST_QUESTION);
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
    expect(trigger.getAttribute('data-slot')).toBe('accordion-trigger');
    expect(trigger.parentElement?.tagName).toBe('H3');
    expect(screen.queryByText(ANSWER)).toBeNull();
  });

  it('puts the trigger into a heading of the level that the caller picks', () => {
    renderAccordionWithHeaderTag('h2');

    const heading = screen.getByRole('heading', { level: 2, name: FIRST_QUESTION });
    expect(heading.contains(getTrigger(FIRST_QUESTION))).toBe(true);
  });

  it('opens an item whose trigger is in no heading', () => {
    renderAccordionWithHeaderTag('div');

    fireEvent.click(getTrigger(FIRST_QUESTION));

    expect(screen.queryByRole('heading')).toBeNull();
    expect(screen.getByRole('region').textContent).toBe(ANSWER);
  });

  it('expands the content when the trigger is activated', () => {
    const onValueChange = vi.fn();
    renderAccordion({ type: 'single', collapsible: true, onValueChange });

    fireEvent.click(getTrigger(FIRST_QUESTION));

    const trigger = getTrigger(FIRST_QUESTION);
    expect(trigger.getAttribute('aria-expanded')).toBe('true');
    expect(trigger.hasAttribute('data-panel-open')).toBe(true);
    const region = screen.getByRole('region');
    expect(region.getAttribute('data-slot')).toBe('accordion-content');
    expect(region.textContent).toBe(ANSWER);
    expect(onValueChange).toHaveBeenLastCalledWith('item-1');
  });

  it('keeps one item open at a time in single mode', () => {
    renderAccordion({ type: 'single', defaultValue: 'item-1' });

    fireEvent.click(getTrigger(SECOND_QUESTION));

    expect(getTrigger(FIRST_QUESTION).getAttribute('aria-expanded')).toBe('false');
    expect(getTrigger(SECOND_QUESTION).getAttribute('aria-expanded')).toBe('true');
  });

  it('does not collapse the open item in single mode unless collapsible', () => {
    renderAccordion({ type: 'single', defaultValue: 'item-1' });

    fireEvent.click(getTrigger(FIRST_QUESTION));

    expect(getTrigger(FIRST_QUESTION).getAttribute('aria-expanded')).toBe('true');
  });

  it('collapses the open item in single mode when collapsible', () => {
    const onValueChange = vi.fn();
    renderAccordion({ type: 'single', collapsible: true, defaultValue: 'item-1', onValueChange });

    fireEvent.click(getTrigger(FIRST_QUESTION));

    expect(getTrigger(FIRST_QUESTION).getAttribute('aria-expanded')).toBe('false');
    expect(onValueChange).toHaveBeenLastCalledWith('');
  });

  it('opens several items in multiple mode and reports the value list', () => {
    const onValueChange = vi.fn();
    renderAccordion({ type: 'multiple', onValueChange });

    fireEvent.click(getTrigger(FIRST_QUESTION));
    fireEvent.click(getTrigger(SECOND_QUESTION));

    expect(getTrigger(FIRST_QUESTION).getAttribute('aria-expanded')).toBe('true');
    expect(getTrigger(SECOND_QUESTION).getAttribute('aria-expanded')).toBe('true');
    expect(onValueChange).toHaveBeenLastCalledWith(['item-1', 'item-2']);
  });

  it.each([
    { key: 'ArrowDown', from: FIRST_QUESTION, to: SECOND_QUESTION },
    { key: 'ArrowDown', from: SECOND_QUESTION, to: FIRST_QUESTION },
    { key: 'ArrowUp', from: FIRST_QUESTION, to: SECOND_QUESTION },
    { key: 'End', from: FIRST_QUESTION, to: SECOND_QUESTION },
    { key: 'Home', from: SECOND_QUESTION, to: FIRST_QUESTION },
  ])('moves focus with $key from "$from" to "$to"', ({ key, from, to }) => {
    renderAccordion({ type: 'multiple' });

    const start = getTrigger(from);
    start.focus();
    fireEvent.keyDown(start, { key });

    expect(document.activeElement).toBe(getTrigger(to));
  });

  it('ignores arrow keys that do not match the orientation', () => {
    renderAccordion({ type: 'multiple' });

    const first = getTrigger(FIRST_QUESTION);
    first.focus();
    fireEvent.keyDown(first, { key: 'ArrowRight' });

    expect(document.activeElement).toBe(first);
  });
});
