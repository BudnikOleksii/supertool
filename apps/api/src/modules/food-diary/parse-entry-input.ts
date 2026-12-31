import type { CreateDiaryEntryDto } from './dtos/create-diary-entry.dto';

export interface DishEntryInput {
  kind: 'dish';
  dishId: string;
  quantity: number;
}

export interface FoodEntryInput {
  kind: 'food';
  calories: number;
  name: string | undefined;
}

interface WrongEntryInput {
  kind: 'wrong';
  message: string;
}

type EntryValues = Omit<CreateDiaryEntryDto, 'date'>;

const buildWrongInput = (message: string): WrongEntryInput => ({ kind: 'wrong', message });

const parseDishInput = (
  dishId: string,
  { quantity, name }: EntryValues,
): DishEntryInput | WrongEntryInput => {
  if (quantity === undefined) {
    return buildWrongInput('quantity must be sent with dishId');
  }

  return name === undefined
    ? { kind: 'dish', dishId, quantity }
    : buildWrongInput('name must not be sent with dishId');
};

export const parseEntryInput = (
  values: EntryValues,
): DishEntryInput | FoodEntryInput | WrongEntryInput => {
  const { dishId, calories, quantity, name } = values;

  if (dishId !== undefined && calories !== undefined) {
    return buildWrongInput('calories must not be sent with dishId');
  }

  if (dishId !== undefined) {
    return parseDishInput(dishId, values);
  }

  if (calories === undefined) {
    return buildWrongInput('dishId or calories must be sent');
  }

  return quantity === undefined
    ? { kind: 'food', calories, name }
    : buildWrongInput('quantity must not be sent without dishId');
};
