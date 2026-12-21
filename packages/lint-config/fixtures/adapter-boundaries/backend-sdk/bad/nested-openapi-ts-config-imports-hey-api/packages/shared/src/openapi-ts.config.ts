import { defineConfig } from '@hey-api/openapi-ts';

export default defineConfig({
  input: '../../../apps/api/openapi.json',
  output: { path: 'generated', clean: true },
});
