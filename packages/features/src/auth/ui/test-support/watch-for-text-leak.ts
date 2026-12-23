import { expect, vi } from 'vitest';

const CONSOLE_METHOD_LIST = ['debug', 'error', 'info', 'log', 'warn'] as const;

interface LeakWatch {
  expectNoLeakOf: (secretList: string[]) => void;
}

export const watchForTextLeak = (): LeakWatch => {
  const consoleSpyList = CONSOLE_METHOD_LIST.map((method) =>
    vi.spyOn(console, method).mockImplementation(() => undefined),
  );

  return {
    expectNoLeakOf: (secretList) => {
      const outputByPlace = {
        page: document.documentElement.outerHTML,
        address: globalThis.location.href,
        console: JSON.stringify(consoleSpyList.map((spy) => spy.mock.calls)),
      };

      for (const secret of secretList) {
        for (const [place, output] of Object.entries(outputByPlace)) {
          expect(output, place).not.toContain(secret);
        }
      }
    },
  };
};
