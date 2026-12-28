import type { TransactionType } from '../../database/schemas/enums';

interface MainCategoryKeyFields {
  name: string;
  type: TransactionType;
}

interface SubcategoryKeyFields extends MainCategoryKeyFields {
  parent: string;
}

export const buildMainCategoryKey = ({ name, type }: MainCategoryKeyFields): string =>
  JSON.stringify([name, type]);

export const buildSubcategoryKey = ({ parent, name, type }: SubcategoryKeyFields): string =>
  JSON.stringify([parent, name, type]);
