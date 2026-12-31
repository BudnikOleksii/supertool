import type { ObjectValuesUnion } from '@supertool/core/src/primitives/utility-types/object-values-union';

export const RECORD_WAY = {
  dish: 'dish',
  newDish: 'newDish',
  food: 'food',
} as const;

export type RecordWay = ObjectValuesUnion<typeof RECORD_WAY>;

export const RECORD_WAY_LIST = Object.values(RECORD_WAY);
