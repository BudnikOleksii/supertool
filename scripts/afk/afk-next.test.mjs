import { describe, expect, it } from 'vitest';

import { formatDirective, MAX_WAIT_SECONDS, parseDirective } from './afk-next.mjs';

describe('parseDirective', () => {
  it.each([
    ['continue', 'work done\nAFK-NEXT: continue', { kind: 'continue' }],
    ['idle', 'AFK-NEXT: idle', { kind: 'idle' }],
    ['wait with seconds', 'AFK-NEXT: wait 300', { kind: 'wait', seconds: 300 }],
    [
      'human with a reason',
      'AFK-NEXT: human needs approval on #12',
      { kind: 'human', reason: 'needs approval on #12' },
    ],
    [
      'stop with a reason',
      'AFK-NEXT: stop claim on a closed issue',
      { kind: 'stop', reason: 'claim on a closed issue' },
    ],
    ['stop without a reason', 'AFK-NEXT: stop', { kind: 'stop', reason: '' }],
    ['surrounding whitespace', '  AFK-NEXT:   idle  \n', { kind: 'idle' }],
    ['Windows line breaks', 'done\r\nAFK-NEXT: continue\r\n', { kind: 'continue' }],
  ])('reads %s', (_name, text, expected) => {
    expect(parseDirective(text)).toEqual(expected);
  });

  it('takes the last directive line when there are several', () => {
    expect(parseDirective('AFK-NEXT: continue\nmore text\nAFK-NEXT: wait 60\ntrailing')).toEqual({
      kind: 'wait',
      seconds: 60,
    });
  });

  it('caps a wait at one hour', () => {
    expect(parseDirective('AFK-NEXT: wait 999999')).toEqual({
      kind: 'wait',
      seconds: MAX_WAIT_SECONDS,
    });
  });

  it.each([
    ['no directive', 'I finished the phase.'],
    ['an empty result', ''],
    ['a missing result', undefined],
    ['an unknown verb', 'AFK-NEXT: retry'],
    ['wait without seconds', 'AFK-NEXT: wait'],
    ['wait with a negative number', 'AFK-NEXT: wait -5'],
    ['wait with a unit', 'AFK-NEXT: wait 5m'],
    ['continue with extra words', 'AFK-NEXT: continue please'],
    ['a directive that is not at line start', 'say AFK-NEXT: idle'],
  ])('returns null for %s', (_name, text) => {
    expect(parseDirective(text)).toBeNull();
  });

  it('lets an invalid last directive win over a valid earlier one', () => {
    expect(parseDirective('AFK-NEXT: continue\nAFK-NEXT: maybe')).toBeNull();
  });
});

describe('formatDirective', () => {
  it.each([
    [{ kind: 'continue' }, 'AFK-NEXT: continue'],
    [{ kind: 'wait', seconds: 120 }, 'AFK-NEXT: wait 120'],
    [{ kind: 'human', reason: 'PR #4 needs approved' }, 'AFK-NEXT: human PR #4 needs approved'],
    [{ kind: 'stop', reason: '' }, 'AFK-NEXT: stop'],
  ])('formats %j', (directive, expected) => {
    expect(formatDirective(directive)).toBe(expected);
    expect(parseDirective(expected)).toEqual(directive);
  });
});
