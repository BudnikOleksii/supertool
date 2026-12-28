const FORMULA_GUARD = "'";
const LEADING_APOSTROPHES_PATTERN = /^'+/u;
const FIRST_CHARACTER_INDEX = 0;
const FORMULA_TRIGGER_SET = new Set(['=', '+', '-', '@', '\t', '\r']);

const checkNeedsFormulaGuard = (field: string): boolean => {
  const text = field.replace(LEADING_APOSTROPHES_PATTERN, '');

  return [text, text.trimStart()].some((candidate) =>
    FORMULA_TRIGGER_SET.has(candidate.charAt(FIRST_CHARACTER_INDEX)),
  );
};

export const addFormulaGuard = (field: string): string =>
  checkNeedsFormulaGuard(field) ? `${FORMULA_GUARD}${field}` : field;

export const removeFormulaGuard = (field: string): string => {
  const unguardedField = field.slice(FORMULA_GUARD.length);

  return field.startsWith(FORMULA_GUARD) && checkNeedsFormulaGuard(unguardedField)
    ? unguardedField
    : field;
};
