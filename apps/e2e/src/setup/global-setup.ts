import { API_HEALTH_URL } from '../constants/environment';
import { insertOperatorRules } from './insert-operator-rules';
import { resetDatabase } from './reset-database';

const DATABASE_UP_MARKER = '"database":"up"';

const assertApiUnderTestIsHealthy = async (): Promise<void> => {
  const response = await fetch(API_HEALTH_URL);
  const body = await response.text();

  if (!response.ok || !body.includes(DATABASE_UP_MARKER)) {
    throw new Error(`The API under test is not healthy: ${API_HEALTH_URL} → ${response.status}`);
  }
};

const globalSetup = async (): Promise<void> => {
  await assertApiUnderTestIsHealthy();
  await resetDatabase();
  await insertOperatorRules();
};

export default globalSetup;
