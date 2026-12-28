import { randomUUID } from 'node:crypto';

import { OPERATOR } from '../constants/environment';
import {
  ACTIVE_RULE_COUNT,
  FINISHED_RULE_AMOUNT,
  FIRST_RULE_DATE,
  FULL_RULE,
  PAUSED_RULE_AMOUNT,
  RHYTHM_LIST,
  RULE_CATEGORY,
} from '../support/operator-rules';
import { changeDisposableDatabase } from './disposable-database';

interface Rule {
  amount: string;
  note: string;
  startDate: string;
  interval: string;
  step: number;
  endDate: string | null;
  lastDate: string | null;
  lastCreatedDate: string | null;
  isPaused: boolean;
}

const FIRST_INDEX = 0;
const COUNT_OFFSET = 1;
const DATE_LENGTH = 10;
const FINISHED_LAST_DATE = '2024-03-01';

const MONTHLY_RULE: Rule = {
  amount: '1.00',
  note: '',
  startDate: FIRST_RULE_DATE,
  interval: 'month',
  step: 1,
  endDate: null,
  lastDate: null,
  lastCreatedDate: null,
  isPaused: false,
};

const getStartDate = (index: number): string => {
  const date = new Date(FIRST_RULE_DATE);
  date.setUTCDate(date.getUTCDate() + index);

  return date.toISOString().slice(FIRST_INDEX, DATE_LENGTH);
};

const getRhythm = (index: number): Pick<Rule, 'interval' | 'step'> => {
  const { interval, step } = RHYTHM_LIST[index - COUNT_OFFSET] ?? MONTHLY_RULE;

  return { interval, step };
};

const buildActiveRule = (index: number): Rule => ({
  ...MONTHLY_RULE,
  ...getRhythm(index),
  amount: `${index + COUNT_OFFSET}.00`,
  startDate: getStartDate(index),
  ...(index === FIRST_INDEX ? FULL_RULE : {}),
});

const RULE_LIST: Rule[] = [
  ...Array.from({ length: ACTIVE_RULE_COUNT }, (_rule, index) => buildActiveRule(index)),
  { ...MONTHLY_RULE, amount: PAUSED_RULE_AMOUNT, isPaused: true },
  {
    ...MONTHLY_RULE,
    amount: FINISHED_RULE_AMOUNT,
    startDate: '2024-01-01',
    endDate: FINISHED_LAST_DATE,
    lastDate: FINISHED_LAST_DATE,
    lastCreatedDate: FINISHED_LAST_DATE,
  },
];

const INSERT_RULE_LIST = `
  INSERT INTO recurring_transactions (
    id, user_id, category_id, type, amount, currency, note, start_date, "interval", step,
    end_date, last_date, last_created_date, is_paused
  )
  SELECT rule.id, category.user_id, category.id, category.type, rule.amount, 'UAH', rule.note,
    rule."startDate", rule."interval", rule.step, rule."endDate", rule."lastDate",
    rule."lastCreatedDate", rule."isPaused"
  FROM jsonb_to_recordset($1::jsonb) AS rule (
    id text, amount numeric, note text, "startDate" date, "interval" recurrence_interval,
    step integer, "endDate" date, "lastDate" date, "lastCreatedDate" date, "isPaused" boolean
  )
  CROSS JOIN transaction_categories AS category
  JOIN transaction_categories AS parent ON parent.id = category.parent_id
  JOIN users ON users.id = category.user_id
  WHERE users.email = $2 AND parent.name = $3 AND category.name = $4
`;

export const insertOperatorRules = async (): Promise<void> => {
  await changeDisposableDatabase(async (client) => {
    const { rowCount } = await client.query(INSERT_RULE_LIST, [
      JSON.stringify(RULE_LIST.map((rule) => ({ ...rule, id: randomUUID() }))),
      OPERATOR.email,
      RULE_CATEGORY.parentName,
      RULE_CATEGORY.name,
    ]);

    if (rowCount !== RULE_LIST.length) {
      throw new Error(
        `The seed has no single category "${RULE_CATEGORY.parentName} / ${RULE_CATEGORY.name}" for the rules of the operator.`,
      );
    }
  });
};
