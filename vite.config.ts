import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { fileURLToPath } from 'node:url'

// Served at the root of greetingsprofessorfalken.net (custom domain). e2e
// still builds with VITE_BASE=/wargames/ to prove subpath parity; set
// VITE_BASE to deploy under a subpath again.
const base = process.env.VITE_BASE ?? '/'

// Content-Security-Policy for the published build (GitHub Pages cannot send
// headers, so it is a <meta>). Everything loads from this origin; the bundle
// has no inline scripts. Build only: the dev server injects inline HMR scripts.
// Navigation (the end-of-game transfer to bondbellandco.com) is not governed
// by CSP, so it keeps working.
const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  "connect-src 'self'",
  "media-src 'self' blob:",
  "object-src 'none'",
  "frame-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
  'upgrade-insecure-requests',
].join('; ')

const cspMeta = (): Plugin => ({
  name: 'csp-meta',
  apply: 'build',
  transformIndexHtml: () => [
    { tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: CSP }, injectTo: 'head-prepend' },
  ],
})

export default defineConfig({
  base,
  plugins: [react(), cspMeta()],
  resolve: {
    alias: {
      '@engine': fileURLToPath(new URL('./src/engine', import.meta.url)),
      '@app': fileURLToPath(new URL('./src/app', import.meta.url)),
    },
  },
})
