import { cookies } from 'next/headers';

export const createServerPorts = async () => ({ cookieHeader: (await cookies()).toString() });
