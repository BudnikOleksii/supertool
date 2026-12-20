import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const LINT_CONFIG_ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
export const REPO_ROOT = dirname(dirname(LINT_CONFIG_ROOT));
export const FIXTURE_ROOT = join(LINT_CONFIG_ROOT, 'fixtures');
export const PLUGIN_ROOT = join(LINT_CONFIG_ROOT, 'plugins');
export const ARCHITECTURE_CONFIG_PATH = join(LINT_CONFIG_ROOT, 'configs', 'architecture.json');
export const LIMITS_PATH = join(LINT_CONFIG_ROOT, 'architecture-limits.json');
export const FIXTURE_SUPPORT_DIRECTORY = 'support';
export const FIXTURE_PLUGIN_PATH = join(
  FIXTURE_ROOT,
  FIXTURE_SUPPORT_DIRECTORY,
  'contour-fixture-plugin.mjs',
);
