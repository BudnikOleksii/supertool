interface FindLeakListParams {
  secretList: string[];
  consoleCallList: unknown[];
}

export const CONSOLE_METHOD_LIST = ['debug', 'error', 'info', 'log', 'warn'] as const;

export const findLeakList = ({ secretList, consoleCallList }: FindLeakListParams): string[] => {
  const outputByPlace = {
    page: document.documentElement.outerHTML,
    address: globalThis.location.href,
    console: JSON.stringify(consoleCallList),
  };

  return Object.entries(outputByPlace)
    .filter(([, output]) => secretList.some((secret) => output.includes(secret)))
    .map(([place]) => place);
};
