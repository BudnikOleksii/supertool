import { UsersApiService } from '@supertool/shared/generated/sdk.gen';

export const fetchProfile = () => UsersApiService.getProfile();
