import { resolve } from 'node:path'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Dev server only: prefix the tab title with "Dev | " (production builds are untouched).
const devTitle = {
  name: 'dev-title',
  apply: 'serve',
  transformIndexHtml: (html) => html.replace(/<title>/, '<title>Dev | '),
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), devTitle],
  // Relative asset paths so the build works on GitHub Pages under
  // either https://<user>.github.io/ or https://<user>.github.io/<repo>/
  base: './',
  build: {
    rollupOptions: {
      input: {
        main: resolve(import.meta.dirname, 'index.html'),
        admin: resolve(import.meta.dirname, 'admin-mhs/index.html'),
      },
    },
  },
})
