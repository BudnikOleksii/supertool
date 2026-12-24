import { parseArgs } from 'node:util';

import { runCli } from './cli.mjs';
import { createContext, withDryRunReport } from './context.mjs';

export const LABEL_ACTION = {
  CREATE: 'create',
  UPDATE: 'update',
  UNCHANGED: 'unchanged',
};

const planLabel = ({ labelKey, wanted, existing }) => {
  if (existing === undefined) {
    return { labelKey, action: LABEL_ACTION.CREATE, wanted };
  }

  const current = {
    name: existing.name,
    color: existing.color.toLowerCase(),
    description: existing.description ?? '',
  };
  const isUnchanged =
    current.name === wanted.name &&
    current.color === wanted.color &&
    current.description === wanted.description;

  return isUnchanged
    ? { labelKey, action: LABEL_ACTION.UNCHANGED, wanted }
    : { labelKey, action: LABEL_ACTION.UPDATE, wanted, current };
};

export const planLabelList = (config, existingLabelList) =>
  Object.entries(config.labels).map(([labelKey, name]) => {
    const { color, description } = config.labelDetails[labelKey];

    return planLabel({
      labelKey,
      wanted: { name, color, description },
      existing: existingLabelList.find((label) => label.name.toLowerCase() === name.toLowerCase()),
    });
  });

export const bootstrapLabels = async ({ gh, config }) => {
  const planList = planLabelList(config, await gh.listLabels());

  for (const plan of planList) {
    if (plan.action === LABEL_ACTION.CREATE) {
      await gh.createLabel(plan.wanted);
    }

    if (plan.action === LABEL_ACTION.UPDATE) {
      await gh.updateLabel(plan.current.name, plan.wanted);
    }
  }

  const countAction = (action) => planList.filter((plan) => plan.action === action).length;

  return {
    ok: true,
    createdCount: countAction(LABEL_ACTION.CREATE),
    updatedCount: countAction(LABEL_ACTION.UPDATE),
    unchangedCount: countAction(LABEL_ACTION.UNCHANGED),
    planList,
  };
};

export const main = async (argList, createCtx = createContext) => {
  const { values } = parseArgs({
    args: argList,
    options: { 'dry-run': { type: 'boolean', default: false } },
  });
  const ctx = createCtx({ dryRun: values['dry-run'] });

  return { output: withDryRunReport(ctx, await bootstrapLabels(ctx)) };
};

if (import.meta.main) {
  await runCli(main);
}
