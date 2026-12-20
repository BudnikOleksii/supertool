import { parseArgs } from 'node:util';

import { runCli } from './cli.mjs';
import { createContext, withDryRunReport } from './context.mjs';

export const LABEL_ACTION = {
  CREATE: 'create',
  UPDATE: 'update',
  UNCHANGED: 'unchanged',
};

export const planLabelList = (config, existingLabelList) =>
  Object.entries(config.labels).map(([labelKey, name]) => {
    const { color, description } = config.labelDetails[labelKey];
    const wanted = { name, color, description };
    const existing = existingLabelList.find(
      (label) => label.name.toLowerCase() === name.toLowerCase(),
    );

    if (existing === undefined) {
      return { labelKey, action: LABEL_ACTION.CREATE, wanted };
    }

    const current = {
      name: existing.name,
      color: existing.color.toLowerCase(),
      description: existing.description ?? '',
    };
    const isUnchanged =
      current.name === name && current.color === color && current.description === description;

    return {
      labelKey,
      action: isUnchanged ? LABEL_ACTION.UNCHANGED : LABEL_ACTION.UPDATE,
      wanted,
      ...(isUnchanged ? {} : { current }),
    };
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
