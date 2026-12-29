import { default as nodeProcess } from 'node:process';

export const readApiUrl = () => nodeProcess.env.API_URL;
