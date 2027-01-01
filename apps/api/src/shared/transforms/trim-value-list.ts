import { trimValue } from './trim-value';

export const trimValueList = ({ value }: { value: unknown }): unknown =>
  Array.isArray(value) ? value.map((item: unknown) => trimValue({ value: item })) : value;
