import { argv, env, exit, stdout } from 'node:process';
import { pathToFileURL } from 'node:url';

import { JOB_LIST } from './changed-areas.mjs';

export const DECISION_JOB = 'init-env';

const RESULT = {
  SUCCESS: 'success',
  SKIPPED: 'skipped',
  MISSING: 'missing',
};
const SWITCHED_OFF = 'false';

const getJobVerdict = ({ job, needs }) => {
  const result = needs[job]?.result ?? RESULT.MISSING;
  const decisionJobSucceeded = needs[DECISION_JOB]?.result === RESULT.SUCCESS;
  const switchedOff = decisionJobSucceeded && needs[DECISION_JOB].outputs?.[job] === SWITCHED_OFF;

  if (result === RESULT.SUCCESS) {
    return { job, result, ok: true, note: 'ran and passed' };
  }

  if (result === RESULT.SKIPPED && switchedOff) {
    return { job, result, ok: true, note: 'skipped on purpose by change detection' };
  }

  if (result === RESULT.SKIPPED) {
    return { job, result, ok: false, note: 'skipped although the change needs it' };
  }

  return { job, result, ok: false, note: 'did not pass' };
};

export const getAggregateVerdict = (needs) => {
  const decisionResult = needs[DECISION_JOB]?.result ?? RESULT.MISSING;
  const decisionVerdict = {
    job: DECISION_JOB,
    result: decisionResult,
    ok: decisionResult === RESULT.SUCCESS,
    note: decisionResult === RESULT.SUCCESS ? 'ran and passed' : 'did not pass',
  };
  const verdictList = [decisionVerdict, ...JOB_LIST.map((job) => getJobVerdict({ job, needs }))];

  return { ok: verdictList.every((verdict) => verdict.ok), verdictList };
};

export const formatAggregateVerdict = ({ ok, verdictList }) => {
  const lineList = verdictList.map(({ job, result, ok: jobOk, note }) => {
    const mark = jobOk ? 'ok  ' : 'FAIL';

    return `${mark}  ${job.padEnd(14)}${result.padEnd(10)}${note}`;
  });
  const summary = ok
    ? 'ci-ok: every needed job passed'
    : 'ci-ok: at least one needed job did not pass';

  return [...lineList, summary].join('\n');
};

export const main = (needsJson) => {
  let needs = {};

  try {
    needs = JSON.parse(needsJson ?? '');
  } catch {
    stdout.write('ci-ok: NEEDS_JSON is missing or is not valid JSON\n');

    return 1;
  }

  const verdict = getAggregateVerdict(needs);
  stdout.write(`${formatAggregateVerdict(verdict)}\n`);

  return verdict.ok ? 0 : 1;
};

if (argv[1] !== undefined && import.meta.url === pathToFileURL(argv[1]).href) {
  exit(main(env.NEEDS_JSON));
}
