import { CURRENCY_CODE_LIST } from './currency';

interface CurrencyOption {
  value: string;
  label: string;
}

export const CURRENCY_OPTION_LIST: CurrencyOption[] = CURRENCY_CODE_LIST.map((code) => ({
  value: code,
  label: code,
}));
