import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://amec.dev',
  output: 'static',
  build: {
    inlineStylesheets: 'auto',
  },
});
