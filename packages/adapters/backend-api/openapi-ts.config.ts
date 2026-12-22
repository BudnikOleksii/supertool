import { defineConfig } from '@hey-api/openapi-ts';

const OPENAPI_DOCUMENT_PATH = '../../../apps/api/openapi.json';
const GENERATED_TYPES_SPECIFIER = './types.gen';
const CONTRACT_TYPES_SPECIFIER = '@supertool/core/src/api-contract/types.gen';
const SKIP_TYPE_CHECK_COMMENT = '// @ts-nocheck';

export default defineConfig([
  {
    input: OPENAPI_DOCUMENT_PATH,
    output: { path: '../../shared/core/src/api-contract', clean: true, entryFile: false },
    plugins: ['@hey-api/typescript'],
  },
  {
    input: OPENAPI_DOCUMENT_PATH,
    output: {
      path: 'src/generated',
      clean: true,
      entryFile: false,
      header: ({ defaultValue, file }) =>
        file === undefined ? [SKIP_TYPE_CHECK_COMMENT, ...defaultValue] : defaultValue,
      module: {
        extension: null,
        resolve: (specifier) =>
          specifier === GENERATED_TYPES_SPECIFIER ? CONTRACT_TYPES_SPECIFIER : undefined,
      },
      postProcess: [{ command: 'rm', args: ['{{path}}/types.gen.ts'] }],
    },
    plugins: [
      '@hey-api/client-fetch',
      {
        name: '@hey-api/sdk',
        operations: {
          strategy: 'byTags',
          containerName: { name: '{{name}}ApiService', case: 'PascalCase' },
        },
      },
    ],
  },
]);
