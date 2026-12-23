import { resolve } from 'node:path'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Dev server only: prefix the tab title with "Dev | " (production builds are untouched).
const devTitle = {
  name: 'dev-title',
  apply: 'serve',
  transformIndexHtml: (html) => html.replace(/<title>/, '<title>Dev | '),
}

// Dev server only: /admin-mhs → /admin-mhs/ (GitHub Pages adds the slash itself; without it
// Vite would serve the main site's index.html instead of the admin page).
const adminSlash = {
  name: 'admin-slash',
  apply: 'serve',
  configureServer(server) {
    server.middlewares.use((req, res, next) => {
      const [path, query] = req.url.split('?')
      if (path !== '/admin-mhs') return next()
      res.statusCode = 301
      res.setHeader('Location', `/admin-mhs/${query ? `?${query}` : ''}`)
      res.end()
    })
  },
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), devTitle, adminSlash],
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
