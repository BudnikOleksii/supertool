import { render, screen } from '@testing-library/react';
import { Fragment } from 'react';
import { describe, expect, it } from 'vitest';

import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from './Card';

const getHeaderClassName = (title: string): string | undefined =>
  screen.getByText(title).closest('[data-slot="card-header"]')?.className;

describe('Card', () => {
  it('renders title, description, content, and footer', () => {
    render(
      <Card>
        <CardHeader>
          <CardTitle>Monthly summary</CardTitle>
          <CardDescription>Your spending this month</CardDescription>
        </CardHeader>
        <CardContent>Body</CardContent>
        <CardFooter>Footer</CardFooter>
      </Card>,
    );

    screen.getByText('Monthly summary');
    screen.getByText('Your spending this month');
    screen.getByText('Body');
    screen.getByText('Footer');
  });

  it('applies the action layout when a CardAction is present in the header', () => {
    render(
      <Card>
        <CardHeader>
          <CardTitle>With action</CardTitle>
          <CardAction>
            <button type="button">Manage</button>
          </CardAction>
        </CardHeader>
      </Card>,
    );

    const header = screen.getByText('With action').closest('[data-slot="card-header"]');

    expect(header?.className).toContain('withAction');
  });

  it('applies the action layout when the CardAction stands inside a Fragment', () => {
    render(
      <CardHeader>
        <>
          <CardTitle>With action</CardTitle>
          <CardAction>Manage</CardAction>
        </>
      </CardHeader>,
    );

    expect(getHeaderClassName('With action')).toContain('withAction');
  });

  it('applies the action layout when the CardAction stands inside nested Fragments', () => {
    render(
      <CardHeader>
        <CardTitle>With action</CardTitle>
        <>
          <Fragment key="action">
            <CardAction>Manage</CardAction>
          </Fragment>
        </>
      </CardHeader>,
    );

    expect(getHeaderClassName('With action')).toContain('withAction');
  });

  it('keeps the layout of a header without an action', () => {
    render(
      <CardHeader>
        <CardTitle>Without action</CardTitle>
        <CardDescription>Description</CardDescription>
      </CardHeader>,
    );

    expect(getHeaderClassName('Without action')).not.toContain('withAction');
  });

  it('keeps the layout of a header without an action when its texts stand inside a Fragment', () => {
    render(
      <CardHeader>
        <>
          <CardTitle>Without action</CardTitle>
          <CardDescription>Description</CardDescription>
        </>
      </CardHeader>,
    );

    expect(getHeaderClassName('Without action')).not.toContain('withAction');
  });
});
