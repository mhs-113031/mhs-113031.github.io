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

// The website moved. Production builds only: both pages just send visitors to the new address, keeping the
// rest of the link (#exam/6/12). The old site's scripts are left out, so no visit is counted twice.
// All the code stays, and `npm run dev` still runs the old site. To bring it back, remove `redirect` from `plugins`.
const NEW_SITE = 'https://mhs-113031.ars-bs23.workers.dev'
const redirect = {
  name: 'redirect',
  apply: 'build',
  transformIndexHtml: {
    order: 'pre',
    handler(html, ctx) {
      const to = `${NEW_SITE}${ctx.path.includes('admin-mhs') ? '/admin-mhs/' : '/'}`
      return html
        .replace('<head>', () => `<head>
    <script>location.replace('${to}' + location.search + location.hash)</script>
    <noscript><meta http-equiv="refresh" content="0; url=${to}" /></noscript>`)
        .replace('<div id="root"></div>', () => `<p>Our website has moved / আমাদের ওয়েবসাইটের নতুন ঠিকানা: <a href="${to}">${to}</a></p>`)
        .replace(/\s*<script type="module"[^>]*><\/script>/, '')
    },
  },
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), devTitle, adminSlash, redirect],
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
