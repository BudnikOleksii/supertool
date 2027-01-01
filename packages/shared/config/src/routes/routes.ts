export const ROUTES = {
  home: '/',
  dashboard: '/dashboard',
  diary: '/diary',
  week: '/week',
  dishes: '/dishes',
  recipes: '/recipes',
  recipesNew: '/recipes/new',
  onboarding: '/onboarding',
  signIn: '/sign-in',
  signUp: '/sign-up',
  settings: '/settings',
  categories: '/categories',
  categoriesNew: '/categories/new',
  transactions: '/transactions',
  transactionsNew: '/transactions/new',
  transactionsByCategory: '/transactions/by-category',
  transactionsRecurring: '/transactions/recurring',
  transactionsRecurringNew: '/transactions/recurring/new',
  transactionsImport: '/transactions/import',
} as const;

export const getCategoryEditPath = (id: string): string => `${ROUTES.categories}/${id}/edit`;

export const getTransactionEditPath = (id: string): string => `${ROUTES.transactions}/${id}/edit`;

export const getRecurringTransactionEditPath = (id: string): string =>
  `${ROUTES.transactionsRecurring}/${id}/edit`;

export const getTransactionsByCategoryDetailPath = (id: string): string =>
  `${ROUTES.transactionsByCategory}/${id}`;

export const getRecipePath = (id: string): string => `${ROUTES.recipes}/${id}`;

export const getRecipeEditPath = (id: string): string => `${getRecipePath(id)}/edit`;

export const DISH_SEARCH_PARAM = 'dishId';

export const getNewRecipeForDishPath = (dishId: string): string =>
  `${ROUTES.recipesNew}?${DISH_SEARCH_PARAM}=${encodeURIComponent(dishId)}`;

export const COPY_FROM_SEARCH_PARAM = 'copyFrom';

export const SAVED_SEARCH_PARAM = 'saved';

export const DELETED_SEARCH_PARAM = 'deleted';
