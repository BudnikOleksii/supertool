'use client';

import type { FC } from 'react';

import { zodResolver } from '@hookform/resolvers/zod';
import { Download } from 'lucide-react';
import dynamic from 'next/dynamic';
import { useForm } from 'react-hook-form';
import { LineChart } from 'recharts';

import { Button } from '@supertool/ui/src/button/Button';

import { exportFormSchema } from '../model/export-form-schema';

const ExportPreview = dynamic(async () => (await import('./ExportPreview')).ExportPreview);

export const ExportMenu: FC = () => {
  const { register } = useForm({ resolver: zodResolver(exportFormSchema) });

  return (
    <form>
      <input {...register('format')} />
      <Button>
        <Download aria-hidden />
      </Button>
      <LineChart />
      <ExportPreview />
    </form>
  );
};
