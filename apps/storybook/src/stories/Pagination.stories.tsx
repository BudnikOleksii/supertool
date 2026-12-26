import type { Meta, StoryObj } from '@storybook/react-vite';
import type { FC } from 'react';

import { useState } from 'react';
import { fn } from 'storybook/test';

import { Pagination } from '@supertool/ui/src/pagination/Pagination';

const meta = {
  title: 'Primitives/Pagination',
  component: Pagination,
  tags: ['autodocs'],
  parameters: { layout: 'centered' },
  args: { page: 1, limit: 20, total: 100, onPageChange: fn() },
} satisfies Meta<typeof Pagination>;

export default meta;

type Story = StoryObj<typeof meta>;

interface PaginationDemoProps {
  initialPage: number;
}

const PaginationDemo: FC<PaginationDemoProps> = ({ initialPage }) => {
  const [page, setPage] = useState(initialPage);

  return <Pagination page={page} limit={20} total={100} onPageChange={setPage} />;
};

export const FirstPage: Story = {
  render: () => <PaginationDemo initialPage={1} />,
};

export const MiddlePage: Story = {
  render: () => <PaginationDemo initialPage={3} />,
};

export const LastPage: Story = {
  render: () => <PaginationDemo initialPage={5} />,
};
