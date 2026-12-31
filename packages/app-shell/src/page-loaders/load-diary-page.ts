import 'server-only';
import { getServerPorts } from '../composition/get-server-ports';
import { requireProfile } from '../guards/require-profile';

interface LoadDiaryPageParams {
  locale: string;
}

export const loadDiaryPage = async ({ locale }: LoadDiaryPageParams): Promise<void> => {
  const { backendApi } = await getServerPorts();

  await requireProfile({ backendApi, locale });
};
