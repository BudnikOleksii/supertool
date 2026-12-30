import { REDACTED_TEXT } from '../shared/errors/redact-failed-query-text';

const SEARCH_NAME = 'search';
const SEARCH_LIST_PREFIX = `${SEARCH_NAME}[`;
const QUERY_START = '?';
const PARAMETER_SEPARATOR = '&';
const VALUE_START = '=';

export const checkIsSearchName = (name: string): boolean =>
  name === SEARCH_NAME || name.startsWith(SEARCH_LIST_PREFIX);

const decodeName = (rawName: string): string => {
  try {
    return decodeURIComponent(rawName);
  } catch {
    return rawName;
  }
};

const redactParameter = (parameter: string): string => {
  const [rawName = '', ...valuePartList] = parameter.split(VALUE_START);

  return valuePartList.length > 0 && checkIsSearchName(decodeName(rawName))
    ? `${rawName}${VALUE_START}${REDACTED_TEXT}`
    : parameter;
};

export const redactSearchOfUrl = (url: string): string => {
  const [path = '', ...queryPartList] = url.split(QUERY_START);
  const query = queryPartList
    .join(QUERY_START)
    .split(PARAMETER_SEPARATOR)
    .map(redactParameter)
    .join(PARAMETER_SEPARATOR);

  return queryPartList.length === 0 ? url : `${path}${QUERY_START}${query}`;
};
