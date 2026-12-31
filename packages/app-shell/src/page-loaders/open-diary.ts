import 'server-only';
import { ROUTES } from '@supertool/config/src/routes/routes';
import { redirect } from '@supertool/lib/src/i18n-navigation/navigation';

interface OpenDiaryParams {
  locale: string;
}

export const openDiary = ({ locale }: OpenDiaryParams): never =>
  redirect({ href: ROUTES.diary, locale });
