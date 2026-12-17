import { readFileSync } from 'node:fs'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { viteSingleFile } from 'vite-plugin-singlefile'

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf-8')) as { version: string }

/** Rename the emitted index.html (single-file build only). */
function renameHtml(name: string): Plugin {
  return {
    name: 'rename-html',
    enforce: 'post',
    generateBundle(_options, bundle) {
      const html = bundle['index.html']
      if (html) html.fileName = name
    },
  }
}

// `vite build --mode single` produces ONE self-contained HTML file
// (dist-single/Rotodynamics.html) with all JavaScript and CSS inlined.
// It opens by double-click, works offline and needs no server.
export default defineConfig(({ mode }) => {
  const single = mode === 'single'
  return {
    base: './',
    define: {
      __APP_VERSION__: JSON.stringify(pkg.version),
    },
    plugins: [
      react(),
      tailwindcss(),
      ...(single ? [viteSingleFile({ removeViteModuleLoader: true }), renameHtml('Rotodynamics.html')] : []),
    ],
    build: single ? { outDir: 'dist-single', emptyOutDir: true } : undefined,
    server: {
      proxy: {
        '/api': 'http://localhost:8000',
      },
    },
  }
})
