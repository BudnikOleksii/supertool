import { createStrictContext } from '../strict-context/create-strict-context';

export interface LatestQuery {
  latestQuery: string;
  replaceQuery: (nextQuery: string) => void;
}

export const [LatestQueryContext, useLatestQuery] =
  createStrictContext<LatestQuery>('LatestQueryContext');
