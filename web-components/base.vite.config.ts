import path from 'node:path'
import { fileURLToPath, URL } from 'node:url'

import tailwindcss from '@tailwindcss/postcss'
import vue from '@vitejs/plugin-vue'
import type { Plugin } from 'vite'

const bokehLibDir = fileURLToPath(
  new URL('./node_modules/@bokeh/bokehjs/build/js/lib/', import.meta.url),
)
const bokehInternalImports = (): Plugin => ({
  name: 'bokeh-internal-imports',
  enforce: 'pre',
  resolveId(source, importer) {
    if (!importer || !path.resolve(importer).startsWith(bokehLibDir)) return null
    if (!/^(main|api|models)(\/|$)/.test(source)) return null
    return path.join(bokehLibDir, source + '.js')
  },
})

/** @type {import('vite').UserConfig} */
export const baseConfig = {
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
      // Vite 8's rolldown-based resolver doesn't honor the `browser` subpath map
      // (`{"./sfc": "iframe-resizer.vue"}`) in `@iframe-resizer/vue/package.json`,
      // so map the SFC entry explicitly.
      '@iframe-resizer/vue/sfc': '@iframe-resizer/vue/iframe-resizer.vue',
      // For the same reason, force the ESM entry of `@iframe-resizer/core` —
      // its `browser` field points at a UMD bundle that has no `default` export
      // when consumed as ESM, breaking `import connectResizer from '@iframe-resizer/core'`.
      '@iframe-resizer/core': '@iframe-resizer/core/index.esm.js',
    },
  },
  build: {
    rolldownOptions: {
      output: {
        // BokehJS resolves model types by class `name`, so minification must not mangle them
        keepNames: true,
      },
    },
  },
  optimizeDeps: {
    // Dev-server dependency pre-bundling doesn't run the top-level plugins
    rolldownOptions: {
      plugins: [bokehInternalImports()],
    },
  },
  css: {
    postcss: {
      plugins: [tailwindcss()],
    },
  },
  plugins: [
    bokehInternalImports(),
    vue({
      template: {
        compilerOptions: {
          isCustomElement: (tag) => ['x'].some((ce) => tag.startsWith(`${ce}-`)),
        },
      },
    }),
  ],
  define: {
    // Bokeh 2.4 expects a global PACKAGE_VERSION to be defined
    PACKAGE_VERSION: JSON.stringify(process.env.npm_package_version),
    // Pinia expects the node `process` global to be defined but support for this
    // was removed in Vite 3
    'process.env.NODE_ENV': `"${process.env.NODE_ENV}"`,
  },
}
