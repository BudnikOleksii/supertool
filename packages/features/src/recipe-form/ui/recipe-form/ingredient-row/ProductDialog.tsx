import type { FC } from 'react';

import { useTranslations } from 'next-intl';

import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import type { DishResponseDto } from '@supertool/core/src/api-contract/types.gen';
import { Dialog } from '@supertool/ui/src/dialog/Dialog';

import type { AddProductAction } from '../../../api/create-add-product-action';

import { ProductForm } from './ProductForm';
import { useAddProduct } from './use-add-product';

interface Props {
  isOpen: boolean;
  initialName: string;
  addAction: AddProductAction;
  getFinalFocus: () => HTMLElement | null;
  onAdded: (dish: DishResponseDto) => void;
  onClose: () => void;
}

export const ProductDialog: FC<Props> = ({
  isOpen,
  initialName,
  addAction,
  getFinalFocus,
  onAdded,
  onClose,
}) => {
  const translate = useTranslations(`${I18N_NAMESPACE.recipeForm}.product`);
  const { errorCode, isPending, dismissError, add } = useAddProduct({ addAction, onAdded });

  const handleClose = (): void => {
    if (!isPending) {
      dismissError();
      onClose();
    }
  };

  return (
    <Dialog
      open={isOpen}
      onOpenChange={handleClose}
      getFinalFocus={getFinalFocus}
      title={translate('title')}
      description={translate('description')}
      closeLabel={translate('close')}
    >
      <ProductForm
        initialName={initialName}
        isPending={isPending}
        errorCode={errorCode}
        onSubmit={add}
        onCancel={handleClose}
      />
    </Dialog>
  );
};
