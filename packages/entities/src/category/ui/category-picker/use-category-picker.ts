import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import type {
  CategoryResponseDto,
  TransactionType,
} from '@supertool/core/src/api-contract/types.gen';

import { buildCategoryHierarchy } from '../../model/category-hierarchy';
import { getCategoryLabel } from '../../model/get-category-label';

interface UseCategoryDataParams {
  categoryList: CategoryResponseDto[];
  transactionType: TransactionType | '';
  value: string;
}

interface UseCategoryPickerParams extends UseCategoryDataParams {
  onValueChange: (categoryId: string) => void;
}

const getSelectedDisplayName = (
  selectedCategory: CategoryResponseDto | undefined,
  categoryList: CategoryResponseDto[],
): string => {
  if (selectedCategory === undefined) {
    return '';
  }

  const parent = categoryList.find((category) => category.id === selectedCategory.parentId);

  return getCategoryLabel({
    categoryName: selectedCategory.name,
    categoryParentName: parent?.name ?? null,
  });
};

const useCategoryData = ({ categoryList, transactionType, value }: UseCategoryDataParams) =>
  useMemo(() => {
    const matchingCategoryList = categoryList.filter(
      (category) => transactionType === '' || category.type === transactionType,
    );
    const { topLevelList, childrenByParentId } = buildCategoryHierarchy(matchingCategoryList);
    const selectedCategory = matchingCategoryList.find((category) => category.id === value);

    return {
      mainCategoryList: topLevelList,
      subcategoryMap: childrenByParentId,
      selectedDisplayName: getSelectedDisplayName(selectedCategory, categoryList),
      selectedMainCategoryId: selectedCategory?.parentId ?? selectedCategory?.id ?? null,
    };
  }, [categoryList, transactionType, value]);

export const useCategoryPicker = ({
  categoryList,
  transactionType,
  value,
  onValueChange,
}: UseCategoryPickerParams) => {
  const [isOpen, setIsOpen] = useState(false);
  const [activeCategoryId, setActiveCategoryId] = useState<string | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);

  const { mainCategoryList, subcategoryMap, selectedDisplayName, selectedMainCategoryId } =
    useCategoryData({ categoryList, transactionType, value });

  const activeSubcategoryList = useMemo(
    () => (activeCategoryId === null ? [] : (subcategoryMap.get(activeCategoryId) ?? [])),
    [activeCategoryId, subcategoryMap],
  );

  useEffect(() => {
    if (!isOpen) {
      return undefined;
    }

    // oxlint-disable-next-line react/set-state-in-effect -- syncs the open panel to the selected category on open; moving it to the open handler is follow-up DEP-02-F2
    setActiveCategoryId(selectedMainCategoryId);

    const handleClickOutside = (event: MouseEvent) => {
      if (
        rootRef.current !== null &&
        !(event.target instanceof Node && rootRef.current.contains(event.target))
      ) {
        setIsOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen, selectedMainCategoryId]);

  const handleToggle = useCallback(() => {
    setIsOpen((previous) => !previous);
  }, []);

  const handleSelectAndClose = useCallback(
    (categoryId: string) => {
      onValueChange(categoryId);
      setIsOpen(false);
    },
    [onValueChange],
  );

  const handleMainCategoryClick = useCallback(
    (categoryId: string) => {
      setActiveCategoryId(categoryId);

      if (!subcategoryMap.has(categoryId)) {
        handleSelectAndClose(categoryId);
      }
    },
    [subcategoryMap, handleSelectAndClose],
  );

  return {
    isOpen,
    rootRef,
    mainCategoryList,
    subcategoryMap,
    activeSubcategoryList,
    activeCategoryId,
    selectedDisplayName,
    selectedMainCategoryId,
    handleToggle,
    handleMainCategoryClick,
    handleSelect: handleSelectAndClose,
    handleActivateCategory: setActiveCategoryId,
  };
};
