import * as nodeProcess from 'process';

const { env } = nodeProcess;

export const readApiUrl = () => env.API_URL;
