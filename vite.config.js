import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';

const partials = ['site-header', 'site-footer'];
export default defineConfig({
  base: './',
  plugins: [{
    name: 'site-layout',
    transformIndexHtml(html) {
      for (const partial of partials) {
        const path = new URL(`./src/${partial}.html`, import.meta.url);
        html = html.replace(`<!-- ${partial} -->`, () => readFileSync(path, 'utf8'));
      }
      return html;
    },
  }],
  build: {
    rollupOptions: { input: { home: 'index.html', polar: 'polar.html' } },
  },
});
