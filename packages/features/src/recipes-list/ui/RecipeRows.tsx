import type { FC } from 'react';

import { getRecipePath } from '@supertool/config/src/routes/routes';
import type { RecipeSummaryResponseDto } from '@supertool/core/src/api-contract/types.gen';
import { CaloriesPerMeasure } from '@supertool/entities/src/recipe/ui/CaloriesPerMeasure';
import { Link } from '@supertool/lib/src/i18n-navigation/navigation';

import styles from './RecipeRows.module.scss';

interface Props {
  recipeList: RecipeSummaryResponseDto[];
}

export const RecipeRows: FC<Props> = ({ recipeList }) => (
  <ul className={styles.list}>
    {recipeList.map(({ id, name, calories, measure }) => (
      <li key={id} className={styles.row}>
        <Link href={getRecipePath(id)} className={styles.link}>
          {name}
          {calories !== null && measure !== null && (
            <span className={styles.calories}>
              <CaloriesPerMeasure calories={calories} measure={measure} />
            </span>
          )}
        </Link>
      </li>
    ))}
  </ul>
);
