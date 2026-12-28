import { FIRST_INDEX, ISO_DATE_LENGTH, LAST_INDEX, MS_PER_MINUTE } from './constants.mjs';
import { getUtcDate, NO_COST_USD } from './run-log.mjs';
import { OTHER_PROGRAM, UNKNOWN_NAME } from './session-usage.mjs';
import { checkRanModel, getTickRecordId, RECORD_KIND } from './usage-store.mjs';

const NO_TIME = 0;
const NO_AMOUNT = 0;
const UNCHANGED_RATIO = 1;
const EMPTY_LIST_LENGTH = 0;
const PERCENT = 100;
const USD_DIGITS = 2;
const MINUTE_DIGITS = 1;
const MINUTES_PER_HOUR = 60;
const TOKENS_PER_MILLION = 1_000_000;
const STORY_ROLE = 'team-lead';
const FIX_PHASE = 'fix';
const HUMAN_DIRECTIVE_PREFIX = 'AFK-NEXT: human';
const NO_VALUE = '—';
// The queue gives no phase to the first tick of a story and to a review.
const DEFAULT_PHASE_MAP = { 'team-lead': 'claim', 'code-reviewer': 'review' };

const COST_MARK = { ESTIMATED: '~', UNKNOWN: '?' };

const SINGLE_COUNT = 1;

export const MARK_LEGEND =
  '`~` is an estimated cost: the share of the subagent in the tokens of its model, or a model without a known price. `?` is a cost that was not reported: a tick then counts at its budget, the most it may cost, and anything else as 0. A story claimed before the period counts from its first tick in it.';

/*
 * The team lead on 2026-12-21, two stories (docs/sdd/tick-analytics-2026-12-21.md): the setup
 * before T-89 and T-92, with other models.
 */
const BASELINE_DATE = '2026-12-21';
const BASELINE_PHASE_MAP = {
  claim: { model: 'claude-sonnet-5-5', tickCount: 2, costUsd: 0.49, minutes: 1.3 },
  spec: { model: 'claude-fable-5-2', tickCount: 2, costUsd: 5.42, minutes: 6.1 },
  'spec-review': { model: 'claude-opus-5-5', tickCount: 2, costUsd: 1.93, minutes: 2.7 },
  implement: { model: 'claude-fable-5-2', tickCount: 2, costUsd: 14.23, minutes: 44.5 },
  review: { model: 'claude-opus-5-5', tickCount: 2, costUsd: 3.49, minutes: 20.7 },
  pr: { model: 'claude-sonnet-5-5', tickCount: 2, costUsd: 0.47, minutes: 1.2 },
  fix: { model: 'claude-fable-5-2', tickCount: 1, costUsd: 1.92, minutes: 6.3 },
};

const sumBy = (list, getValue) =>
  list.reduce((total, item) => total + (getValue(item) ?? NO_AMOUNT), NO_AMOUNT);
const formatNumber = (value, digits) => value.toFixed(digits);
const formatMinutes = (milliseconds) => formatNumber(milliseconds / MS_PER_MINUTE, MINUTE_DIGITS);
const formatMillions = (tokens) => formatNumber(tokens / TOKENS_PER_MILLION, USD_DIGITS);
const formatPercent = (part, whole) =>
  whole === NO_COST_USD ? NO_VALUE : `${Math.round((part / whole) * PERCENT)} %`;

const checkIsUnknown = (item) =>
  item.costUnknown === true || item.costUsd === null || item.costUsd === undefined;

const checkIsEstimated = (item) => item.isEstimated === true || item.hasUnknownPrice === true;

const getCostMark = (list) => {
  if (list.some(checkIsUnknown)) {
    return COST_MARK.UNKNOWN;
  }

  return list.some(checkIsEstimated) ? COST_MARK.ESTIMATED : '';
};

// With `count`, the cost of one of them.
const formatCost = (list, count = SINGLE_COUNT) => {
  const mark = getCostMark(list);
  const cost = formatNumber(sumBy(list, (item) => item.costUsd) / count, USD_DIGITS);

  return mark === '' ? cost : `${mark} ${cost}`;
};

const escapeCell = (value) => String(value ?? NO_VALUE).replaceAll('|', String.raw`\|`);
const formatRow = (cellList) => `| ${cellList.map(escapeCell).join(' | ')} |`;

const formatTable = ({ title, headList, rowList }) =>
  [
    `## ${title}`,
    '',
    ...(rowList.length === EMPTY_LIST_LENGTH
      ? ['No data.']
      : [formatRow(headList), formatRow(headList.map(() => '---')), ...rowList.map(formatRow)]),
    '',
  ].join('\n');

const groupByCost = (list, getKey) =>
  [...Map.groupBy(list, getKey).values()].toSorted(
    (first, second) => sumBy(second, (item) => item.costUsd) - sumBy(first, (item) => item.costUsd),
  );

const buildPhaseTable = (tickList) => {
  const total = sumBy(tickList, (tick) => tick.costUsd);

  return {
    title: 'By role, phase and model',
    headList: ['Role', 'Phase', 'Model', 'Ticks', 'USD', 'Share', 'USD per tick', 'Minutes'],
    rowList: groupByCost(tickList, (tick) => `${tick.role} ${tick.phase} ${tick.model}`).map(
      (list) => {
        const [{ role, phase, model }] = list;
        const cost = sumBy(list, (tick) => tick.costUsd);

        return [
          role,
          phase,
          model,
          list.length,
          formatCost(list),
          formatPercent(cost, total),
          formatCost(list, list.length),
          formatMinutes(sumBy(list, (tick) => tick.durationMs)),
        ];
      },
    ),
  };
};

const withField = (item, fieldMap) => ({ ...item, ...fieldMap });

const toModelRowList = (tick) =>
  (tick.record?.modelList ?? []).length === EMPTY_LIST_LENGTH
    ? [{ model: `${tick.model} (no tokens)`, costUsd: tick.costUsd, costUnknown: tick.costUnknown }]
    : tick.record.modelList.map((usage) =>
        withField(usage, { hasUnknownPrice: tick.hasUnknownPrice }),
      );

const buildModelTable = (tickList) => ({
  title: 'By model, tokens in millions',
  headList: ['Model', 'USD', 'Input', 'Output', 'Cache read', 'Cache write'],
  rowList: groupByCost(tickList.flatMap(toModelRowList), ({ model }) => model).map((list) => [
    list[FIRST_INDEX].model,
    formatCost(list),
    formatMillions(sumBy(list, (usage) => usage.inputTokens)),
    formatMillions(sumBy(list, (usage) => usage.outputTokens)),
    formatMillions(sumBy(list, (usage) => usage.cacheReadTokens)),
    formatMillions(
      sumBy(list, (usage) => usage.cacheWriteShortTokens) +
        sumBy(list, (usage) => usage.cacheWriteLongTokens),
    ),
  ]),
});

const buildSubagentTable = (tickList) => {
  const subagentList = tickList.flatMap((tick) =>
    (tick.record?.subagentList ?? []).map((subagent) => withField(subagent, { isEstimated: true })),
  );

  return {
    title: 'By subagent',
    headList: ['Subagent', 'Model', 'Runs', 'USD', 'USD per run', 'Minutes'],
    rowList: groupByCost(subagentList, ({ type, model }) => `${type} ${model}`).map((list) => [
      list[FIRST_INDEX].type,
      list[FIRST_INDEX].model,
      list.length,
      formatCost(list),
      formatCost(list, list.length),
      formatMinutes(sumBy(list, ({ durationMs }) => durationMs)),
    ]),
  };
};

const getStartTime = (tick) => Date.parse(tick.at);
const getEndTime = (tick) => getStartTime(tick) + (tick.durationMs ?? NO_TIME);

// Ticks of two roles may overlap, so their time is joined and not added up.
const measureWorkingTime = (tickList) => {
  let endTime = NO_TIME;
  let total = NO_TIME;

  for (const tick of tickList.toSorted(
    (first, second) => getStartTime(first) - getStartTime(second),
  )) {
    total += Math.max(NO_TIME, getEndTime(tick) - Math.max(endTime, getStartTime(tick)));
    endTime = Math.max(endTime, getEndTime(tick));
  }

  return total;
};

const checkIsHumanStop = (tick) => (tick.directive ?? '').startsWith(HUMAN_DIRECTIVE_PREFIX);

// The runner looks at a waiting pull request every few minutes: the same reason is one stop.
const listHumanStops = (tickList) =>
  tickList.filter(
    (tick, index) =>
      checkIsHumanStop(tick) && tick.directive !== tickList[index + LAST_INDEX]?.directive,
  );

const listPullNumbers = (leadTickList) =>
  new Set(leadTickList.flatMap((tick) => [tick.gates?.pr, tick.merge?.pr]).filter(Boolean));

const toStory = (number, { leadTickList, reviewTickList }) => {
  const pullNumberSet = listPullNumbers(leadTickList);
  const reviewList = reviewTickList.filter((tick) => pullNumberSet.has(tick.item));
  const mergeTick = leadTickList.find((tick) => tick.merge !== undefined);
  const endTime = mergeTick === undefined ? null : getEndTime(mergeTick);
  const tickList = [...leadTickList, ...reviewList];

  return {
    number,
    pullNumberList: [...pullNumberSet],
    leadTickList,
    reviewList,
    costUsd: sumBy(tickList, (tick) => tick.costUsd),
    fixCount: leadTickList.filter((tick) => tick.phase === FIX_PHASE && checkRanModel(tick)).length,
    humanStopList: listHumanStops(leadTickList),
    wallTime: endTime === null ? null : endTime - getStartTime(leadTickList[FIRST_INDEX]),
    workingTime: measureWorkingTime(
      tickList.filter((tick) => endTime === null || getStartTime(tick) <= endTime),
    ),
  };
};

const buildStoryList = (entryList) => {
  const reviewTickList = entryList.filter((entry) => entry.role === 'code-reviewer');
  const leadMap = Map.groupBy(
    entryList.filter((entry) => entry.role === STORY_ROLE && Number.isInteger(entry.item)),
    (entry) => entry.item,
  );

  return [...leadMap]
    .filter(([, leadTickList]) => leadTickList.some(checkRanModel))
    .map(([number, leadTickList]) => toStory(number, { leadTickList, reviewTickList }));
};

const formatHours = (milliseconds) =>
  milliseconds === null
    ? NO_VALUE
    : formatNumber(milliseconds / MS_PER_MINUTE / MINUTES_PER_HOUR, MINUTE_DIGITS);

const buildStoryTable = (storyList) => ({
  title: 'By story',
  headList: [
    'Story',
    'PR',
    'Team lead USD',
    'Reviewer USD',
    'Fix rounds',
    'Stops for a human',
    'Hours, claim to merge',
    'Of them a tick ran',
  ],
  rowList: storyList.map((story) => [
    `#${story.number}`,
    story.pullNumberList.map((number) => `#${number}`).join(', ') || null,
    formatCost(story.leadTickList),
    formatCost(story.reviewList),
    story.fixCount,
    story.humanStopList.length,
    formatHours(story.wallTime),
    story.wallTime === null ? null : formatPercent(story.workingTime, story.wallTime),
  ]),
});

const buildDenialTable = (recordList) => {
  const deniedList = recordList.flatMap((record) => record.deniedList ?? []);
  const groupList = [
    ...Map.groupBy(deniedList, ({ tool, program }) => `${tool} ${program}`).values(),
  ].map((list) => ({
    tool: list[FIRST_INDEX].tool,
    program: list[FIRST_INDEX].program,
    count: sumBy(list, ({ count }) => count),
  }));

  return {
    title: 'Denied tool calls',
    headList: ['Tool', 'Program', 'Count'],
    rowList: groupList
      .toSorted((first, second) => second.count - first.count)
      .map(({ tool, program, count }) => [
        tool === UNKNOWN_NAME ? OTHER_PROGRAM : tool,
        program,
        count,
      ]),
  };
};

const buildSessionTable = (recordList) => {
  const groupMap = Map.groupBy(
    recordList.filter((record) => record.kind !== RECORD_KIND.TICK),
    (record) => `${record.at.slice(FIRST_INDEX, ISO_DATE_LENGTH)} ${record.kind}`,
  );

  return {
    title: 'Sessions outside the runner, by the day of their start',
    headList: ['Day', 'Kind', 'Sessions', 'USD', 'Subagents'],
    rowList: [...groupMap]
      .toSorted()
      .map(([, list]) => [
        getUtcDate(new Date(list[FIRST_INDEX].at)),
        list[FIRST_INDEX].kind,
        list.length,
        formatCost(list),
        sumBy(list, (record) => record.subagentList.length),
      ]),
  };
};

const formatChange = (value, baseValue) => {
  const change = Math.round((value / baseValue - UNCHANGED_RATIO) * PERCENT);

  return `${change > NO_TIME ? '+' : ''}${change} %`;
};

const buildBaselineTable = (tickList) => {
  const phaseMap = Map.groupBy(
    tickList.filter(
      (tick) => tick.role === STORY_ROLE && getUtcDate(new Date(tick.at)) > BASELINE_DATE,
    ),
    (tick) => tick.phase,
  );

  return {
    title: 'Team lead against 2026-12-21, per tick',
    headList: [
      'Phase',
      'Model then',
      'Model now',
      'USD then',
      'USD now',
      'Change',
      'Minutes then',
      'Minutes now',
      'Ticks now',
    ],
    rowList: Object.entries(BASELINE_PHASE_MAP)
      .filter(([phase]) => phaseMap.has(phase))
      .map(([phase, base]) => {
        const list = phaseMap.get(phase);
        const baseCost = base.costUsd / base.tickCount;
        const cost = sumBy(list, (tick) => tick.costUsd) / list.length;

        return [
          phase,
          base.model,
          [...new Set(list.map((tick) => tick.model))].join(', '),
          formatNumber(baseCost, USD_DIGITS),
          formatCost(list, list.length),
          formatChange(cost, baseCost),
          formatNumber(base.minutes / base.tickCount, MINUTE_DIGITS),
          formatMinutes(sumBy(list, (tick) => tick.durationMs) / list.length),
          list.length,
        ];
      }),
  };
};

const joinRecords = (entryList, recordList) => {
  const recordMap = new Map(recordList.map((record) => [record.id, record]));

  return entryList.map((entry) => {
    const record = recordMap.get(getTickRecordId(entry));

    return withField(entry, {
      phase: entry.phase ?? DEFAULT_PHASE_MAP[entry.role] ?? null,
      hasUnknownPrice: record?.hasUnknownPrice,
      record,
    });
  });
};

const formatDocument = ({ title, since, until, tickList, tableList }) =>
  [
    `# ${title}`,
    '',
    `Ticks from ${getUtcDate(new Date(tickList[FIRST_INDEX]?.at ?? since))} to ${getUtcDate(until)}: ${tickList.length}, ${formatCost(tickList)} USD. Times are UTC.`,
    '',
    MARK_LEGEND,
    '',
    ...tableList.map(formatTable),
  ].join('\n');

const selectPeriod = (list, since) =>
  list
    .filter((item) => item.at >= since.toISOString())
    .toSorted((first, second) => getStartTime(first) - getStartTime(second));

const readPeriod = ({ entryList, recordList, since }) => {
  const periodEntryList = joinRecords(selectPeriod(entryList, since), recordList);

  return {
    entryList: periodEntryList,
    recordList: selectPeriod(recordList, since),
    tickList: periodEntryList.filter(checkRanModel),
  };
};

const buildCommonTableList = ({ entryList, tickList }) => [
  buildPhaseTable(tickList),
  buildModelTable(tickList),
  buildSubagentTable(tickList),
  buildStoryTable(buildStoryList(entryList)),
];

export const buildReport = ({ since, until, ...source }) => {
  const period = readPeriod({ ...source, since });

  return formatDocument({
    title: 'AI usage',
    since,
    until,
    tickList: period.tickList,
    tableList: [
      ...buildCommonTableList(period),
      buildDenialTable(period.recordList),
      buildSessionTable(period.recordList),
    ],
  });
};

// Goes to the public repository: ticks only, nothing of the sessions outside the runner.
export const buildSnapshot = ({ since, until, ...source }) => {
  const period = readPeriod({ ...source, since });

  return formatDocument({
    title: `Tick analytics — ${getUtcDate(until)}`,
    since,
    until,
    tickList: period.tickList,
    tableList: [
      ...buildCommonTableList(period),
      buildDenialTable(period.recordList.filter((record) => record.kind === RECORD_KIND.TICK)),
      buildBaselineTable(period.tickList),
    ],
  });
};

const buildStopTable = (story) => ({
  title: 'Stops for a human',
  headList: ['At', 'Phase', 'Reason'],
  rowList: story.humanStopList.map((tick) => [
    tick.at,
    tick.phase,
    tick.directive.slice(HUMAN_DIRECTIVE_PREFIX.length).trim(),
  ]),
});

export const buildStoryReport = ({ number, since, until, ...source }) => {
  const { entryList } = readPeriod({ ...source, since });
  const story = buildStoryList(entryList).find((item) => item.number === number);

  if (story === undefined) {
    return null;
  }

  const tickList = [...story.leadTickList, ...story.reviewList].filter(checkRanModel);

  return formatDocument({
    title: `AI usage of story #${number}`,
    since,
    until,
    tickList,
    tableList: [
      buildStoryTable([story]),
      buildPhaseTable(tickList),
      buildSubagentTable(tickList),
      buildStopTable(story),
      buildDenialTable(tickList.map((tick) => tick.record).filter(Boolean)),
    ],
  });
};
