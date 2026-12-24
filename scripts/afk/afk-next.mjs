export const DIRECTIVE = {
  CONTINUE: 'continue',
  WAIT: 'wait',
  IDLE: 'idle',
  HUMAN: 'human',
  STOP: 'stop',
};

export const MAX_WAIT_SECONDS = 3600;

const DIRECTIVE_LINE_PATTERN = /^\s*AFK-NEXT:(?<directive>.*)$/;
const LINE_BREAK_PATTERN = /\r?\n/;
const POSITIVE_INTEGER_PATTERN = /^[1-9][0-9]*$/;
const REASON_DIRECTIVE_SET = new Set([DIRECTIVE.HUMAN, DIRECTIVE.STOP]);
const BARE_DIRECTIVE_SET = new Set([DIRECTIVE.CONTINUE, DIRECTIVE.IDLE]);

export const findDirectiveLine = (text) =>
  (text ?? '')
    .split(LINE_BREAK_PATTERN)
    .map((line) => DIRECTIVE_LINE_PATTERN.exec(line))
    .findLast((match) => match !== null)
    ?.groups.directive.trim() ?? null;

const parseDirectiveLine = (line) => {
  const [kind = '', ...restList] = line.split(/\s+/);
  const rest = restList.join(' ');

  if (BARE_DIRECTIVE_SET.has(kind) && rest === '') {
    return { kind };
  }

  if (kind === DIRECTIVE.WAIT && POSITIVE_INTEGER_PATTERN.test(rest)) {
    return { kind, seconds: Math.min(Number(rest), MAX_WAIT_SECONDS) };
  }

  if (REASON_DIRECTIVE_SET.has(kind)) {
    return { kind, reason: rest };
  }

  return null;
};

export const parseDirective = (text) => {
  const line = findDirectiveLine(text);

  return line === null ? null : parseDirectiveLine(line);
};

export const formatDirective = (directive) => {
  if (directive.kind === DIRECTIVE.WAIT) {
    return `AFK-NEXT: wait ${directive.seconds}`;
  }

  if (REASON_DIRECTIVE_SET.has(directive.kind)) {
    return `AFK-NEXT: ${directive.kind} ${directive.reason}`.trimEnd();
  }

  return `AFK-NEXT: ${directive.kind}`;
};
