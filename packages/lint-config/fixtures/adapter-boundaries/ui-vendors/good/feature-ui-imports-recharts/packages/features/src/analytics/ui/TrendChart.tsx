import { TrendingUp } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { LineChart } from 'recharts';

export const TrendChart = () => (
  <LineChart data={[]} title={String(useForm().formState.isDirty)}>
    <TrendingUp />
  </LineChart>
);
