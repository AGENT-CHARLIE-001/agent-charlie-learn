import { defineConfig } from 'vite'
import tailwindcss from '@tailwindcss/vite'
import manifest from './manifest.json' with { type: 'json' }

export default defineConfig({
  base: './',
  build: { target: 'chrome116' },
  plugins: [
    tailwindcss(),
    {
      name: 'package-manifest',
      generateBundle() {
        this.emitFile({
          type: 'asset',
          fileName: 'manifest.json',
          source: JSON.stringify(manifest, null, 2),
        })
      },
    },
  ],
})
