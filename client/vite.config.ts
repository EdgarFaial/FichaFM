import { fileURLToPath, URL } from 'node:url'
import fs from 'node:fs'
import path from 'node:path'

import { defineConfig, type Plugin } from 'vite'
import vue from '@vitejs/plugin-vue'

const mirrorDistToRootPlugin = (): Plugin => {
  let clientRoot = ''
  let outDir = 'dist'
  return {
    name: 'mirror-dist-to-root',
    apply: 'build',
    configResolved(config) {
      clientRoot = config.root
      outDir = config.build.outDir || 'dist'
    },
    closeBundle() {
      const baseRoot = clientRoot || path.resolve(process.cwd())
      const clientDist = path.resolve(baseRoot, outDir)
      const rootDir = path.resolve(baseRoot, '..')
      const rootPkg = path.join(rootDir, 'package.json')
      const rootDist = path.join(rootDir, 'dist')

      if (fs.existsSync(clientDist) && fs.existsSync(rootPkg) && clientDist !== rootDist) {
        fs.rmSync(rootDist, { recursive: true, force: true })
        fs.cpSync(clientDist, rootDist, { recursive: true })
      }
    },
  }
}

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [vue(), mirrorDistToRootPlugin()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url))
    }
  },
  server: {
    proxy: {
      '/api': {
        target: 'http://localhost:3000',
        changeOrigin: true,
      },
    },
  },

})
