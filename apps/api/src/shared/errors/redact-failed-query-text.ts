export const REDACTED_TEXT = '[Redacted]';

const FAILED_QUERY_START = 'Failed query: ';
const PARAMS_START = '\nparams: ';

export const buildFailedQueryText = (query: string): string =>
  `${FAILED_QUERY_START}${query}${PARAMS_START}${REDACTED_TEXT}`;

export const redactFailedQueryText = (text: string): string => {
  const [textBefore = '', ...queryPartList] = text.split(FAILED_QUERY_START);
  const [query = '', ...paramsPartList] = queryPartList
    .join(FAILED_QUERY_START)
    .split(PARAMS_START);

  return paramsPartList.length === 0 ? text : `${textBefore}${buildFailedQueryText(query)}`;
};
