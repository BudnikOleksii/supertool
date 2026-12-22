import type { FC } from 'react';

import { ChevronRight } from 'lucide-react';

import { cn } from '@supertool/ui/src/lib/utils';

import styles from './CategoryOption.module.scss';

const CHEVRON_SIZE = 14;

interface Props {
  label: string;
  categoryId?: string;
  isSelected: boolean;
  isActive?: boolean;
  hasSubcategories?: boolean;
  onSelect: () => void;
}

export const CategoryOption: FC<Props> = ({
  label,
  categoryId,
  isSelected,
  isActive = false,
  hasSubcategories = false,
  onSelect,
}) => (
  <button
    type="button"
    role="option"
    data-category-id={categoryId}
    aria-selected={isSelected}
    className={cn(styles.option, isActive && styles.active, isSelected && styles.selected)}
    onClick={onSelect}
  >
    <span className={styles.name}>{label}</span>
    {hasSubcategories && <ChevronRight size={CHEVRON_SIZE} className={styles.chevron} />}
  </button>
);
