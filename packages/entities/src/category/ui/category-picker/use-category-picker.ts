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

const useActiveCategory = (selectedMainCategoryId: string | null) => {
  const [activeCategoryId, setActiveCategoryId] = useState(selectedMainCategoryId);
  const [followedCategoryId, setFollowedCategoryId] = useState(selectedMainCategoryId);

  if (followedCategoryId !== selectedMainCategoryId) {
    setFollowedCategoryId(selectedMainCategoryId);
    setActiveCategoryId(selectedMainCategoryId);
  }

  return { activeCategoryId, setActiveCategoryId };
};

const useClickOutside = (isOpen: boolean, onClickOutside: () => void) => {
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) {
      return undefined;
    }

    const handleMouseDown = (event: MouseEvent) => {
      if (
        rootRef.current !== null &&
        !(event.target instanceof Node && rootRef.current.contains(event.target))
      ) {
        onClickOutside();
      }
    };

    document.addEventListener('mousedown', handleMouseDown);

    return () => {
      document.removeEventListener('mousedown', handleMouseDown);
    };
  }, [isOpen, onClickOutside]);

  return rootRef;
};

export const useCategoryPicker = ({
  categoryList,
  transactionType,
  value,
  onValueChange,
}: UseCategoryPickerParams) => {
  const [isOpen, setIsOpen] = useState(false);
  const { selectedMainCategoryId, subcategoryMap, ...categoryData } = useCategoryData({
    categoryList,
    transactionType,
    value,
  });
  const { activeCategoryId, setActiveCategoryId } = useActiveCategory(selectedMainCategoryId);

  const handleClose = useCallback(() => {
    setIsOpen(false);
  }, []);

  const rootRef = useClickOutside(isOpen, handleClose);

  const handleOpen = useCallback(() => {
    setActiveCategoryId(selectedMainCategoryId);
    setIsOpen(true);
  }, [selectedMainCategoryId, setActiveCategoryId]);

  const handleSelect = useCallback(
    (categoryId: string) => {
      onValueChange(categoryId);
      handleClose();
    },
    [onValueChange, handleClose],
  );

  const handleMainCategoryClick = useCallback(
    (categoryId: string) => {
      setActiveCategoryId(categoryId);

      if (!subcategoryMap.has(categoryId)) {
        handleSelect(categoryId);
      }
    },
    [subcategoryMap, handleSelect, setActiveCategoryId],
  );

  return {
    ...categoryData,
    isOpen,
    rootRef,
    subcategoryMap,
    activeSubcategoryList: subcategoryMap.get(activeCategoryId ?? '') ?? [],
    activeCategoryId,
    selectedMainCategoryId,
    handleOpen,
    handleClose,
    handleMainCategoryClick,
    handleSelect,
    handleActivateCategory: setActiveCategoryId,
  };
};
