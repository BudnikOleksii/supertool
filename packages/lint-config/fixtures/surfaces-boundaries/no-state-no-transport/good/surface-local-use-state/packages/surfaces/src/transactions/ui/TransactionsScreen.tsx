'use client';

import { useState } from 'react';

export const TransactionsScreen = () => {
  const [open, setOpen] = useState(false);

  return <button onClick={() => setOpen(!open)}>{String(open)}</button>;
};
