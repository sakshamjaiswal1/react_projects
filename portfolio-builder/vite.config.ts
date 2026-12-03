import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { Readable } from 'node:stream'
import { localProfile } from './netlify/functions/profile.mts'
import localAgent from './local-agent.mts'
import { portfolioScript } from './src/portfolio.ts'

const require = createRequire(import.meta.url)
const englishOcr = resolve(require.resolve('@tesseract.js-data/eng'), '../4.0.0_best_int/eng.traineddata.gz')
const pdfRoot = resolve(require.resolve('pdfjs-dist'), '../..')
const pdfAssets = new Map(['cmaps', 'standard_fonts', 'wasm', 'iccs'].flatMap((directory) =>
  readdirSync(resolve(pdfRoot, directory)).map((file) => [directory + '/' + file, resolve(pdfRoot, directory, file)] as const)))

export default defineConfig({
  server: {
    watch: { ignored: ['**/.portfolio-jobs/**'] },
    fs: { deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/.portfolio-jobs/**'] },
  },
  plugins: [react(), tailwindcss(), localAgent(), {
    name: 'portfolio-document-assets',
    configureServer(server) {
      server.middlewares.use('/ocr/eng.traineddata.gz', (_request, response) => {
        response.setHeader('Content-Type', 'application/octet-stream')
        response.end(readFileSync(englishOcr))
      })
      server.middlewares.use('/pdf-resources', (request, response, next) => {
        const file = pdfAssets.get((request.url ?? '').slice(1))
        if (!file) return next()
        response.setHeader('Content-Type', file.endsWith('.wasm') ? 'application/wasm' : 'application/octet-stream')
        response.end(readFileSync(file))
      })
    },
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'ocr/eng.traineddata.gz', source: readFileSync(englishOcr) })
      for (const [name, file] of pdfAssets) this.emitFile({ type: 'asset', fileName: 'pdf-resources/' + name, source: readFileSync(file) })
    },
  }, {
    name: 'portfolio-builder-script-policy',
    apply: 'build',
    generateBundle: {
      order: 'post',
      handler(_options, bundle) {
        const page = bundle['index.html']
        if (page?.type !== 'asset' || typeof page.source !== 'string') this.error('Missing builder HTML')
        const digest = (script: string) => 'sha256-' + createHash('sha256').update(script).digest('base64')
        const hashes = [digest(portfolioScript)]
        // Allow the emitted scripts by integrity, rather than trusting every
        // same-origin script. Netlify's badge loader is also served on this origin.
        page.source = page.source.replace(/(<script\b[^>]*\bsrc="([^"]+)"[^>]*)(>)/g, (_tag, start, url, end) => {
          const entry = bundle[url.replace(/^\//, '')]
          if (entry?.type !== 'chunk') return _tag
          const hash = digest(entry.code)
          hashes.push(hash)
          return start + ' integrity="' + hash + '"' + end
        })
        if (hashes.length < 2) this.error('Missing builder script integrity hash')
        // Module imports need an allowed asset path. The Netlify badge loader
        // is served from /.netlify/scripts/, outside these build asset paths.
        const hostAssets = [process.env.URL, process.env.DEPLOY_URL, process.env.DEPLOY_PRIME_URL].flatMap((value) => {
          if (!value) return []
          try { return [new URL('/assets/', value).href] } catch { return [] }
        })
        const scriptSources = [...new Set([
          ...hashes.map((hash) => "'" + hash + "'"), ...hostAssets,
          'https://*.netlify.app/assets/', 'http://127.0.0.1:*/assets/', 'http://localhost:*/assets/',
        ])]
        const policy = 'script-src ' + scriptSources.join(' ') + "; worker-src 'self' blob:"
        // Keep the policy in the generated HTML so it always ships with matching scripts.
        page.source = page.source.replace('<head>', '<head><meta http-equiv="Content-Security-Policy" content="' + policy + '">')
      },
    },
  }, {
    name: 'portfolio-profile-preview',
    configureServer(server) {
      server.middlewares.use('/api/profile', async (req, res) => {
        const headers = req.headers.range ? { Range: req.headers.range } : undefined
        const response = await localProfile(new Request('http://localhost/api/profile' + (req.url ?? '/'), { headers }))
        res.statusCode = response.status
        response.headers.forEach((value, key) => res.setHeader(key, value))
        if (response.body) Readable.from(response.body).pipe(res)
        else res.end()
      })
    },
  }],
})
