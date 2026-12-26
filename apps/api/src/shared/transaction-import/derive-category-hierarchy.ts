import type {
  CategoryHierarchy,
  ChildCategory,
  SeedSourceRecord,
  TopLevelCategory,
} from './seed.types';

import { buildMainCategoryKey, buildSubcategoryKey } from './category-key';
import { normalizeTransactionType } from './normalize-transaction-type';

interface CategoryNode {
  category: TopLevelCategory;
  childByKey: Map<string, ChildCategory>;
}

export const deriveCategoryHierarchy = (recordList: SeedSourceRecord[]): CategoryHierarchy => {
  const nodeByKey = new Map<string, CategoryNode>();

  recordList.forEach((record) => {
    const category = { name: record.Category, type: normalizeTransactionType(record.Type) };
    const categoryKey = buildMainCategoryKey(category);
    const node = nodeByKey.get(categoryKey) ?? { category, childByKey: new Map() };

    if (record.Subcategory) {
      const child = { name: record.Subcategory, type: category.type, parentName: category.name };
      node.childByKey.set(buildSubcategoryKey({ ...child, parent: categoryKey }), child);
    }

    nodeByKey.set(categoryKey, node);
  });

  const topLevelList: TopLevelCategory[] = [];
  const childList: ChildCategory[] = [];

  nodeByKey.forEach(({ category, childByKey }) => {
    topLevelList.push(category);
    childByKey.forEach((child) => {
      childList.push(child);
    });
  });

  return { topLevelList, childList };
};
