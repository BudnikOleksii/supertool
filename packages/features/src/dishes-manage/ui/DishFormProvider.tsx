'use client';

import type { FC, PropsWithChildren } from 'react';

import { useLocale, useTranslations } from 'next-intl';
import { useRef } from 'react';

import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import { ROUTES } from '@supertool/config/src/routes/routes';
import { buildListPlaceQuery } from '@supertool/entities/src/transaction/model/list-place';
import { useRouter } from '@supertool/lib/src/i18n-navigation/navigation';
import { Dialog } from '@supertool/ui/src/dialog/Dialog';

import type { CreateDishAction } from '../api/create-create-dish-action';
import type { UpdateDishAction } from '../api/create-update-dish-action';
import type { DishListPlace } from '../model/parse-dishes-search-params';

import { useSaveDish } from './dish-form-provider/use-save-dish';
import { DishForm } from './DishForm';
import { DishFormContext } from './form-context/dish-form-context';

interface Props {
  createAction: CreateDishAction;
  updateAction: UpdateDishAction;
  place: DishListPlace;
}

export const DishFormProvider: FC<PropsWithChildren<Props>> = ({
  createAction,
  updateAction,
  place,
  children,
}) => {
  const translate = useTranslations(`${I18N_NAMESPACE.dishesManage}.form`);
  const locale = useLocale();
  const router = useRouter();
  const nameRef = useRef<HTMLInputElement>(null);

  const showPlace = (nextPlace: DishListPlace): void => {
    if (nextPlace.page !== place.page || nextPlace.search !== place.search) {
      router.replace({ pathname: ROUTES.dishes, query: buildListPlaceQuery(nextPlace) });
    }
  };

  const { contextValue, isOpen, isPending, dish, errorCode, handleClose, handleSave } = useSaveDish(
    {
      createAction,
      updateAction,
      place,
      locale,
      onSaved: showPlace,
    },
  );

  return (
    <DishFormContext value={contextValue}>
      {children}
      <Dialog
        open={isOpen}
        onOpenChange={handleClose}
        initialFocusRef={nameRef}
        title={translate(dish === null ? 'createTitle' : 'editTitle')}
        description={translate(dish?.areCaloriesFromRecipe ? 'recipeDescription' : 'description')}
        closeLabel={translate('close')}
      >
        <DishForm
          dish={dish}
          isPending={isPending}
          errorCode={errorCode}
          nameRef={nameRef}
          onSave={handleSave}
          onCancel={handleClose}
        />
      </Dialog>
    </DishFormContext>
  );
};
