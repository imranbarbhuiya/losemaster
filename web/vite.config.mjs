import { readFileSync, existsSync } from 'node:fs'
import { defineConfig } from 'vite'

if (!existsSync(new URL('./engine/losemaster.wasm', import.meta.url))) {
  throw new Error('Build the Blood engine first. Run python3 tools/build_wasm.py from the repository root.')
}

export default defineConfig({
  server: {
    port: Number(process.env.PORT) || undefined,
    host: process.env.HOST,
    allowedHosts: ['losemaster.localhost'],
  },
  build: { license: { fileName: 'licenses.txt' } },
  plugins: [
    {
      name: 'asset-headers',
      generateBundle(_, bundle) {
        // Wildcard cache rules also make a transient 404 immutable during a rollout.
        const headers = readFileSync(new URL('./_headers', import.meta.url), 'utf8')
        const assets = Object.keys(bundle)
          .filter((file) => file.startsWith('assets/'))
          .sort()
          .map((file) => `\n/${file}\n  Cache-Control: public, max-age=31536000, immutable\n`)
        this.emitFile({ type: 'asset', fileName: '_headers', source: headers + assets.join('') })
      },
    },
    {
      name: 'font-notice',
      generateBundle() {
        this.emitFile({
          type: 'asset',
          fileName: 'font-license.txt',
          source: ['@fontsource-variable/plus-jakarta-sans', '@fontsource/cinzel', '@fontsource/bodoni-moda']
            .map((font) => readFileSync(new URL(`./node_modules/${font}/LICENSE`, import.meta.url), 'utf8'))
            .join('\n\n'),
        })
      },
    },
  ],
  worker: { format: 'es' },
})
