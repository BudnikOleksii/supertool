import { env } from 'node:process';

export const getApiUrl = () => env.API_URL;
