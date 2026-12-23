import type { ReactNode } from 'react';

export interface RowActionsParams {
  id: string;
  formattedAmount: string;
  formattedDate: string;
}

export type RenderRowActions = (params: RowActionsParams) => ReactNode;

export type RenderSelect = (params: { id: string }) => ReactNode;

export type RenderSelectionArea = (params: {
  visibleIdList: string[];
  children: ReactNode;
}) => ReactNode;
