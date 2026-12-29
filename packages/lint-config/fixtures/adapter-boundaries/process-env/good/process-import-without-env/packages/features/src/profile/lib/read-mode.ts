import nodeProcess from 'node:process';

const settings = { env: 'test' };

export const readMode = () => `${nodeProcess.platform} ${settings.env}`;
