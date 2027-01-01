import { ApiProperty } from '@nestjs/swagger';

import { DISH_MEASURE_LIST } from '@supertool/config/src/api-limits/dish';
import type { DishMeasure } from '@supertool/config/src/api-limits/dish';
import { RECIPE_QUANTITY_UNIT_LIST } from '@supertool/config/src/api-limits/recipe';
import type { RecipeQuantityUnit } from '@supertool/config/src/api-limits/recipe';
import { RECIPE_CALORIES_PROBLEM } from '@supertool/core/src/primitives/calories/calculate-recipe-calories';
import type { RecipeCaloriesProblem } from '@supertool/core/src/primitives/calories/calculate-recipe-calories';

import { OPENAPI_ENUM_NAME } from '../../../shared/constants/openapi-enum-name';
import { RecipeYieldDto } from './recipe-yield.dto';

const RECIPE_CALORIES_PROBLEM_LIST = Object.values(RECIPE_CALORIES_PROBLEM);

export class RecipeIngredientResponseDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty({
    type: 'number',
    nullable: true,
    description: 'null, like the unit, when the recipe names no quantity',
  })
  quantity!: number | null;

  @ApiProperty({
    enum: RECIPE_QUANTITY_UNIT_LIST,
    enumName: OPENAPI_ENUM_NAME.recipeQuantityUnit,
    nullable: true,
  })
  unit!: RecipeQuantityUnit | null;

  @ApiProperty({
    type: 'string',
    nullable: true,
    description: 'The dish that the ingredient follows',
  })
  dishId!: string | null;

  @ApiProperty({
    enum: DISH_MEASURE_LIST,
    enumName: OPENAPI_ENUM_NAME.dishMeasure,
    nullable: true,
    description: 'Of its dish, also when that is gone. null for an ingredient without a dish',
  })
  measure!: DishMeasure | null;

  @ApiProperty({ type: 'integer', nullable: true, description: 'The calories of one measure' })
  caloriesPerMeasure!: number | null;

  @ApiProperty({
    type: 'integer',
    nullable: true,
    description: 'The calories of the quantity. null without a quantity or without a dish',
  })
  calories!: number | null;
}

export class RecipeCaloriesResponseDto {
  @ApiProperty({
    type: 'integer',
    nullable: true,
    description: 'Of all ingredients, rounded from the exact sum. Known also without a yield',
  })
  wholeRecipe!: number | null;

  @ApiProperty({
    type: 'integer',
    nullable: true,
    description: 'The calories of one portion or of 100 g, by the yield',
  })
  perMeasure!: number | null;

  @ApiProperty({
    enum: DISH_MEASURE_LIST,
    enumName: OPENAPI_ENUM_NAME.dishMeasure,
    nullable: true,
  })
  measure!: DishMeasure | null;

  @ApiProperty({
    enum: RECIPE_CALORIES_PROBLEM_LIST,
    enumName: OPENAPI_ENUM_NAME.recipeCaloriesProblem,
    isArray: true,
    description:
      'Why perMeasure is null. An ingredient without calories has a quantity and calories null',
  })
  problemList!: RecipeCaloriesProblem[];
}

export class RecipeResponseDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty({ type: [RecipeIngredientResponseDto] })
  ingredientList!: RecipeIngredientResponseDto[];

  @ApiProperty({ type: [String], description: 'The steps of cooking in their order' })
  stepList!: string[];

  @ApiProperty({ type: RecipeYieldDto, nullable: true })
  yield!: RecipeYieldDto | null;

  @ApiProperty({ type: RecipeCaloriesResponseDto })
  calories!: RecipeCaloriesResponseDto;

  @ApiProperty({
    type: 'string',
    nullable: true,
    description: 'The dish of the recipe, from the first time its calories are known',
  })
  dishId!: string | null;

  @ApiProperty()
  createdAt!: string;

  @ApiProperty()
  updatedAt!: string;
}
