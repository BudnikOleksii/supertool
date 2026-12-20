export const DIRECTIVE = {
  CONTINUE: 'continue',
  WAIT: 'wait',
  IDLE: 'idle',
  HUMAN: 'human',
  STOP: 'stop',
};

export const MAX_WAIT_SECONDS = 3600;

const DIRECTIVE_LINE_PATTERN = /^\s*AFK-NEXT:(.*)$/;
const LINE_BREAK_PATTERN = /\r?\n/;
const POSITIVE_INTEGER_PATTERN = /^[1-9][0-9]*$/;
const REASON_DIRECTIVE_LIST = [DIRECTIVE.HUMAN, DIRECTIVE.STOP];
const BARE_DIRECTIVE_LIST = [DIRECTIVE.CONTINUE, DIRECTIVE.IDLE];

export const findDirectiveLine = (text) =>
  (text ?? '')
    .split(LINE_BREAK_PATTERN)
    .map((line) => DIRECTIVE_LINE_PATTERN.exec(line))
    .findLast((match) => match !== null)?.[1]
    .trim() ?? null;

export const parseDirective = (text) => {
  const line = findDirectiveLine(text);

  if (line === null) {
    return null;
  }

  const [kind = '', ...restList] = line.split(/\s+/);
  const rest = restList.join(' ');

  if (BARE_DIRECTIVE_LIST.includes(kind) && rest === '') {
    return { kind };
  }

  if (kind === DIRECTIVE.WAIT && POSITIVE_INTEGER_PATTERN.test(rest)) {
    return { kind, seconds: Math.min(Number(rest), MAX_WAIT_SECONDS) };
  }

  if (REASON_DIRECTIVE_LIST.includes(kind)) {
    return { kind, reason: rest };
  }

  return null;
};

export const formatDirective = (directive) => {
  if (directive.kind === DIRECTIVE.WAIT) {
    return `AFK-NEXT: wait ${directive.seconds}`;
  }

  if (REASON_DIRECTIVE_LIST.includes(directive.kind)) {
    return `AFK-NEXT: ${directive.kind} ${directive.reason}`.trimEnd();
  }

  return `AFK-NEXT: ${directive.kind}`;
};
