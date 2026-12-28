import type { TransactionType } from '../../database/schemas/enums';

export interface SeedSourceRecord {
  Date: string;
  Category: string;
  Type: string;
  Amount: string;
  Currency: string;
  Subcategory?: string | undefined;
}

export interface TopLevelCategory {
  name: string;
  type: TransactionType;
}

export interface ChildCategory {
  name: string;
  type: TransactionType;
  parentName: string;
}

export interface CategoryHierarchy {
  topLevelList: TopLevelCategory[];
  childList: ChildCategory[];
}

export interface NearDuplicateCluster {
  normalizedKey: string;
  rawNameList: string[];
  hasMixedScript: boolean;
}

export interface SeedReport {
  inserted: number;
  skippedDuplicates: number;
  topLevelCreated: number;
  childrenCreated: number;
  nearDuplicateClusterList: NearDuplicateCluster[];
}

export interface ImportResult {
  report: SeedReport;
  createdTopLevelNameList: string[];
  createdChildNameList: string[];
}

export type CheckImportResult = (result: ImportResult) => void;
