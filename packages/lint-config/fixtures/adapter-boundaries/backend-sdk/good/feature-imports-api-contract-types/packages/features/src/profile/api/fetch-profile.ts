import type { UserResponseDto } from '@supertool/core/src/api-contract/types.gen';

export const fetchStatus = (): Promise<Response> => fetch('https://status.example.com/health');

export type Profile = UserResponseDto;
