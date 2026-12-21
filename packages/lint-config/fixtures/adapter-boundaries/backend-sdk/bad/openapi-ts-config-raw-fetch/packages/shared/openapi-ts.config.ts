import { defineConfig } from '@hey-api/openapi-ts';

const loadSpec = async () => fetch('/api/openapi.json');

export default defineConfig({
  input: await loadSpec(),
  output: { path: 'src/generated', clean: true },
});
