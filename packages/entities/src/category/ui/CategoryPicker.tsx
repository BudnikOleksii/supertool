'use client';

import type { ComponentProps, FC, Ref } from 'react';

import { ChevronRight } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useId } from 'react';

import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import type {
  CategoryResponseDto,
  TransactionType,
} from '@supertool/core/src/api-contract/types.gen';
import { cn } from '@supertool/ui/src/lib/utils';

import { CategoryOption } from './category-picker/CategoryOption';
import { useCategoryPicker } from './category-picker/use-category-picker';
import { usePanelAlignment } from './category-picker/use-panel-alignment';
import { usePickerFocus } from './category-picker/use-picker-focus';
import styles from './CategoryPicker.module.scss';

const CHEVRON_SIZE = 16;

interface Props {
  categoryList: CategoryResponseDto[];
  transactionType: TransactionType | '';
  value: string;
  onValueChange: (categoryId: string) => void;
  ariaLabel: string;
  showAllOption?: boolean;
  error?: boolean;
  isFormField?: boolean;
  errorId?: string | undefined;
  ref?: Ref<HTMLButtonElement>;
}

interface FormFieldParams {
  name: string;
  listId: string | undefined;
  errorId: string | undefined;
}

const getFormFieldProps = ({
  name,
  listId,
  errorId,
}: FormFieldParams): ComponentProps<'button'> => ({
  role: 'combobox',
  'aria-label': name,
  'aria-controls': listId,
  'aria-invalid': errorId === undefined ? undefined : true,
  'aria-describedby': errorId,
});

export const CategoryPicker: FC<Props> = ({
  categoryList,
  transactionType,
  value,
  onValueChange,
  ariaLabel,
  showAllOption = false,
  error = false,
  isFormField = false,
  errorId,
  ref,
}) => {
  const mainListId = useId();
  const translate = useTranslations(`${I18N_NAMESPACE.category}.picker`);
  const {
    isOpen,
    rootRef,
    mainCategoryList,
    subcategoryMap,
    activeSubcategoryList,
    activeCategoryId,
    selectedDisplayName,
    selectedMainCategoryId,
    handleOpen,
    handleClose,
    handleMainCategoryClick,
    handleSelect,
    handleActivateCategory,
  } = useCategoryPicker({ categoryList, transactionType, value, onValueChange });
  const { triggerRef, panelRef, handleTriggerKeyDown, handlePanelKeyDown } = usePickerFocus({
    ref,
    isOpen,
    activeCategoryId,
    onOpen: handleOpen,
    onClose: handleClose,
    onActivateCategory: handleActivateCategory,
  });

  usePanelAlignment(isOpen, panelRef);

  const emptyValueLabel = translate(showAllOption ? 'allCategories' : 'placeholder');
  const triggerLabel = selectedDisplayName === '' ? emptyValueLabel : selectedDisplayName;
  const activeCategoryName = mainCategoryList.find(
    (category) => category.id === activeCategoryId,
  )?.name;

  return (
    <div className={styles.root} ref={rootRef}>
      <button
        ref={triggerRef}
        type="button"
        className={cn(styles.trigger, error && styles.triggerError)}
        onClick={isOpen ? handleClose : handleOpen}
        onKeyDown={handleTriggerKeyDown}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-label={ariaLabel}
        {...(isFormField &&
          getFormFieldProps({
            name: `${ariaLabel}, ${triggerLabel}`,
            listId: isOpen ? mainListId : undefined,
            errorId,
          }))}
      >
        <span
          className={cn(
            styles.triggerText,
            selectedDisplayName === '' && !showAllOption && styles.placeholder,
          )}
        >
          {triggerLabel}
        </span>
        <ChevronRight
          size={CHEVRON_SIZE}
          className={cn(styles.chevron, isOpen && styles.chevronOpen)}
        />
      </button>

      {isOpen && (
        <div ref={panelRef} className={styles.picker} onKeyDown={handlePanelKeyDown}>
          <div id={mainListId} className={styles.mainList} role="listbox" aria-label={ariaLabel}>
            {showAllOption && (
              <CategoryOption
                label={translate('allCategories')}
                isSelected={value === ''}
                onSelect={() => {
                  handleSelect('');
                }}
              />
            )}
            {mainCategoryList.map((category) => (
              <CategoryOption
                key={category.id}
                label={category.name}
                categoryId={category.id}
                isSelected={selectedMainCategoryId === category.id}
                isActive={activeCategoryId === category.id}
                hasSubcategories={subcategoryMap.has(category.id)}
                onSelect={() => {
                  handleMainCategoryClick(category.id);
                }}
              />
            ))}
          </div>

          {activeCategoryId !== null && Boolean(activeSubcategoryList.length) && (
            <div
              className={styles.subList}
              role="listbox"
              aria-label={activeCategoryName ?? ariaLabel}
            >
              <CategoryOption
                label={
                  showAllOption
                    ? translate('allInCategory', { category: activeCategoryName ?? '' })
                    : (activeCategoryName ?? '')
                }
                isSelected={value === activeCategoryId}
                onSelect={() => {
                  handleSelect(activeCategoryId);
                }}
              />
              {activeSubcategoryList.map((subcategory) => (
                <CategoryOption
                  key={subcategory.id}
                  label={subcategory.name}
                  isSelected={value === subcategory.id}
                  onSelect={() => {
                    handleSelect(subcategory.id);
                  }}
                />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
