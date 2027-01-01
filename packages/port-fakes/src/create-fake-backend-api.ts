import type { BackendApi } from '@supertool/core/src/ports/backend-api';

export type FakeBackendApiOverrides = {
  [Tag in keyof BackendApi]?: Partial<BackendApi[Tag]>;
};

const createUnansweredMethod = (method: string) => async (): Promise<never> => {
  throw new Error(`The fake BackendApi has no answer for "${method}"`);
};

export const createFakeBackendApi = (overrides: FakeBackendApiOverrides = {}): BackendApi => ({
  transactions: {
    findAll: createUnansweredMethod('transactions.findAll'),
    findOne: createUnansweredMethod('transactions.findOne'),
    create: createUnansweredMethod('transactions.create'),
    update: createUnansweredMethod('transactions.update'),
    remove: createUnansweredMethod('transactions.remove'),
    bulkDelete: createUnansweredMethod('transactions.bulkDelete'),
    importPreview: createUnansweredMethod('transactions.importPreview'),
    importExecute: createUnansweredMethod('transactions.importExecute'),
    export: createUnansweredMethod('transactions.export'),
    ...overrides.transactions,
  },
  recurringTransactions: {
    findAll: createUnansweredMethod('recurringTransactions.findAll'),
    findOne: createUnansweredMethod('recurringTransactions.findOne'),
    create: createUnansweredMethod('recurringTransactions.create'),
    update: createUnansweredMethod('recurringTransactions.update'),
    pause: createUnansweredMethod('recurringTransactions.pause'),
    resume: createUnansweredMethod('recurringTransactions.resume'),
    remove: createUnansweredMethod('recurringTransactions.remove'),
    bulkDelete: createUnansweredMethod('recurringTransactions.bulkDelete'),
    ...overrides.recurringTransactions,
  },
  categories: {
    findAll: createUnansweredMethod('categories.findAll'),
    create: createUnansweredMethod('categories.create'),
    createDefaults: createUnansweredMethod('categories.createDefaults'),
    update: createUnansweredMethod('categories.update'),
    remove: createUnansweredMethod('categories.remove'),
    ...overrides.categories,
  },
  dishes: {
    findAll: createUnansweredMethod('dishes.findAll'),
    create: createUnansweredMethod('dishes.create'),
    update: createUnansweredMethod('dishes.update'),
    remove: createUnansweredMethod('dishes.remove'),
    ...overrides.dishes,
  },
  recipes: {
    findAll: createUnansweredMethod('recipes.findAll'),
    findOne: createUnansweredMethod('recipes.findOne'),
    create: createUnansweredMethod('recipes.create'),
    update: createUnansweredMethod('recipes.update'),
    remove: createUnansweredMethod('recipes.remove'),
    ...overrides.recipes,
  },
  foodDiary: {
    getToday: createUnansweredMethod('foodDiary.getToday'),
    getDay: createUnansweredMethod('foodDiary.getDay'),
    getCurrentWeek: createUnansweredMethod('foodDiary.getCurrentWeek'),
    getWeek: createUnansweredMethod('foodDiary.getWeek'),
    createEntry: createUnansweredMethod('foodDiary.createEntry'),
    updateEntry: createUnansweredMethod('foodDiary.updateEntry'),
    removeEntry: createUnansweredMethod('foodDiary.removeEntry'),
    setDailyLimit: createUnansweredMethod('foodDiary.setDailyLimit'),
    ...overrides.foodDiary,
  },
  analytics: {
    getMonthlySummary: createUnansweredMethod('analytics.getMonthlySummary'),
    getCategoryBreakdown: createUnansweredMethod('analytics.getCategoryBreakdown'),
    getMonthlyTrend: createUnansweredMethod('analytics.getMonthlyTrend'),
    getTopCategories: createUnansweredMethod('analytics.getTopCategories'),
    getDailySpending: createUnansweredMethod('analytics.getDailySpending'),
    getByCategory: createUnansweredMethod('analytics.getByCategory'),
    ...overrides.analytics,
  },
  users: {
    me: createUnansweredMethod('users.me'),
    updateMe: createUnansweredMethod('users.updateMe'),
    deleteMe: createUnansweredMethod('users.deleteMe'),
    ...overrides.users,
  },
});
