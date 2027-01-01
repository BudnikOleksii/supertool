export const getMessageList = (details: unknown): string[] => {
  if (typeof details !== 'object' || details === null || !('messages' in details)) {
    return [];
  }

  const { messages } = details;

  return Array.isArray(messages)
    ? messages.filter((message): message is string => typeof message === 'string')
    : [];
};
