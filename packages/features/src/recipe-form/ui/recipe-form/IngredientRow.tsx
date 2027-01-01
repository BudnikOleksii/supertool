import type { FC } from 'react';

import { useState } from 'react';

import type { DishResponseDto } from '@supertool/core/src/api-contract/types.gen';

import type { AddProductAction } from '../../api/create-add-product-action';

import { IngredientCalories } from './ingredient-row/IngredientCalories';
import { IngredientName } from './ingredient-row/IngredientName';
import { LinkedName } from './ingredient-row/LinkedName';
import { ProductDialog } from './ingredient-row/ProductDialog';
import { QuantityFields } from './ingredient-row/QuantityFields';
import { useIngredientLink } from './ingredient-row/use-ingredient-link';
import styles from './IngredientRow.module.scss';

interface Props {
  index: number;
  dishList: DishResponseDto[];
  addProductAction: AddProductAction;
  onProductAdded: (dish: DishResponseDto) => void;
}

export const IngredientRow: FC<Props> = ({ index, dishList, addProductAction, onProductAdded }) => {
  const [isProductOpen, setIsProductOpen] = useState(false);
  const { link, name, quantityRef, chooseDish, removeLink } = useIngredientLink(index);

  return (
    <div className={styles.row}>
      <div className={styles.name}>
        {link === null ? (
          <IngredientName
            index={index}
            dishList={dishList}
            onChoose={chooseDish}
            onProductOpen={() => {
              setIsProductOpen(true);
            }}
          />
        ) : (
          <LinkedName index={index} name={name} link={link} onUnlink={removeLink} />
        )}
      </div>
      <QuantityFields index={index} isUnitFixed={link !== null} quantityRef={quantityRef} />
      <IngredientCalories index={index} />
      <ProductDialog
        isOpen={isProductOpen}
        initialName={name}
        addAction={addProductAction}
        getFinalFocus={() => (link === null ? null : quantityRef.current)}
        onAdded={(dish) => {
          onProductAdded(dish);
          chooseDish(dish);
          setIsProductOpen(false);
        }}
        onClose={() => {
          setIsProductOpen(false);
        }}
      />
    </div>
  );
};
