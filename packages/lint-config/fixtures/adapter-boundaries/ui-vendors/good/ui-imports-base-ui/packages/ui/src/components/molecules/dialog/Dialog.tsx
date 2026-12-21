import { Dialog as BaseDialog } from '@base-ui/react/dialog';
import { X } from 'lucide-react';
import { toast } from 'sonner';

export const Dialog = () => (
  <BaseDialog.Root onOpenChange={() => toast('closed')}>
    <X />
  </BaseDialog.Root>
);
