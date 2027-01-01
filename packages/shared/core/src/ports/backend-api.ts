import type {
  AnalyticsGetMonthlySummaryData,
  AnalyticsGetTopCategoriesData,
  BulkDeleteRecurringTransactionsDto,
  BulkDeleteResponseDto,
  BulkDeleteTransactionsDto,
  ByCategoryResponseDto,
  CategoryBreakdownResponseDto,
  CategoryResponseDto,
  CreateCategoryDto,
  CreateDiaryEntryDto,
  CreateDishDto,
  CreateRecipeDto,
  CreateRecurringTransactionDto,
  CreateTransactionDto,
  DailySpendingResponseDto,
  DefaultCategoriesResponseDto,
  DeleteCategoryDto,
  DailyLimitResponseDto,
  DiaryDayResponseDto,
  DiaryEntryResponseDto,
  DiaryWeekResponseDto,
  DishesFindAllData,
  DishListResponseDto,
  DishResponseDto,
  MonthlySummaryResponseDto,
  RecipeListResponseDto,
  RecipeResponseDto,
  RecipesFindAllData,
  RecurringTransactionListResponseDto,
  RecurringTransactionResponseDto,
  RecurringTransactionsFindAllData,
  TopCategoriesResponseDto,
  TransactionImportPreviewResponseDto,
  TransactionImportResponseDto,
  TransactionListResponseDto,
  TransactionResponseDto,
  TransactionsExportData,
  TransactionsFindAllData,
  TrendResponseDto,
  UpdateCategoryDto,
  SetDailyLimitDto,
  UpdateDiaryEntryDto,
  UpdateDishDto,
  UpdateRecipeDto,
  UpdateRecurringTransactionDto,
  UpdateTransactionDto,
  UpdateUserDto,
  UserResponseDto,
} from '../api-contract/types.gen';

export type TransactionListQuery = NonNullable<TransactionsFindAllData['query']>;
export type TransactionExportQuery = TransactionsExportData['query'];
export type RecurringTransactionListQuery = NonNullable<RecurringTransactionsFindAllData['query']>;
export type DishListQuery = NonNullable<DishesFindAllData['query']>;
export type RecipeListQuery = NonNullable<RecipesFindAllData['query']>;
export type DateRangeQuery = AnalyticsGetMonthlySummaryData['query'];
export type TopCategoriesQuery = AnalyticsGetTopCategoriesData['query'];

export interface ExportedFile {
  content: Blob;
  fileName: string | undefined;
  isTruncated: boolean;
}

export interface TransactionsApi {
  findAll: (query: TransactionListQuery) => Promise<TransactionListResponseDto>;
  findOne: (id: string) => Promise<TransactionResponseDto>;
  create: (body: CreateTransactionDto) => Promise<TransactionResponseDto>;
  update: (id: string, body: UpdateTransactionDto) => Promise<TransactionResponseDto>;
  remove: (id: string) => Promise<void>;
  bulkDelete: (body: BulkDeleteTransactionsDto) => Promise<BulkDeleteResponseDto>;
  importPreview: (file: File) => Promise<TransactionImportPreviewResponseDto>;
  importExecute: (file: File, previewToken: string) => Promise<TransactionImportResponseDto>;
  export: (query: TransactionExportQuery) => Promise<ExportedFile>;
}

export interface RecurringTransactionsApi {
  findAll: (query: RecurringTransactionListQuery) => Promise<RecurringTransactionListResponseDto>;
  findOne: (id: string) => Promise<RecurringTransactionResponseDto>;
  create: (body: CreateRecurringTransactionDto) => Promise<RecurringTransactionResponseDto>;
  update: (
    id: string,
    body: UpdateRecurringTransactionDto,
  ) => Promise<RecurringTransactionResponseDto>;
  pause: (id: string) => Promise<RecurringTransactionResponseDto>;
  resume: (id: string) => Promise<RecurringTransactionResponseDto>;
  remove: (id: string) => Promise<void>;
  bulkDelete: (body: BulkDeleteRecurringTransactionsDto) => Promise<BulkDeleteResponseDto>;
}

export interface CategoriesApi {
  findAll: () => Promise<CategoryResponseDto[]>;
  create: (body: CreateCategoryDto) => Promise<CategoryResponseDto>;
  createDefaults: () => Promise<DefaultCategoriesResponseDto>;
  update: (id: string, body: UpdateCategoryDto) => Promise<CategoryResponseDto>;
  remove: (id: string, body: DeleteCategoryDto) => Promise<void>;
}

export interface DishesApi {
  findAll: (query: DishListQuery) => Promise<DishListResponseDto>;
  create: (body: CreateDishDto) => Promise<DishResponseDto>;
  update: (id: string, body: UpdateDishDto) => Promise<DishResponseDto>;
  remove: (id: string) => Promise<void>;
}

export interface RecipesApi {
  findAll: (query: RecipeListQuery) => Promise<RecipeListResponseDto>;
  findOne: (id: string) => Promise<RecipeResponseDto>;
  create: (body: CreateRecipeDto) => Promise<RecipeResponseDto>;
  update: (id: string, body: UpdateRecipeDto) => Promise<RecipeResponseDto>;
  remove: (id: string) => Promise<void>;
}

export interface FoodDiaryApi {
  getToday: () => Promise<DiaryDayResponseDto>;
  getDay: (date: string) => Promise<DiaryDayResponseDto>;
  getCurrentWeek: () => Promise<DiaryWeekResponseDto>;
  getWeek: (date: string) => Promise<DiaryWeekResponseDto>;
  createEntry: (body: CreateDiaryEntryDto) => Promise<DiaryEntryResponseDto>;
  updateEntry: (id: string, body: UpdateDiaryEntryDto) => Promise<DiaryEntryResponseDto>;
  removeEntry: (id: string) => Promise<void>;
  setDailyLimit: (body: SetDailyLimitDto) => Promise<DailyLimitResponseDto>;
}

export interface AnalyticsApi {
  getMonthlySummary: (query: DateRangeQuery) => Promise<MonthlySummaryResponseDto>;
  getCategoryBreakdown: (query: DateRangeQuery) => Promise<CategoryBreakdownResponseDto>;
  getMonthlyTrend: (query: DateRangeQuery) => Promise<TrendResponseDto>;
  getTopCategories: (query: TopCategoriesQuery) => Promise<TopCategoriesResponseDto>;
  getDailySpending: (query: DateRangeQuery) => Promise<DailySpendingResponseDto>;
  getByCategory: (query: DateRangeQuery) => Promise<ByCategoryResponseDto>;
}

export interface UsersApi {
  me: () => Promise<UserResponseDto>;
  updateMe: (body: UpdateUserDto) => Promise<UserResponseDto>;
  deleteMe: () => Promise<void>;
}

export interface BackendApi {
  transactions: TransactionsApi;
  recurringTransactions: RecurringTransactionsApi;
  categories: CategoriesApi;
  dishes: DishesApi;
  recipes: RecipesApi;
  foodDiary: FoodDiaryApi;
  analytics: AnalyticsApi;
  users: UsersApi;
}
