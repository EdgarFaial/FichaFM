import { fileURLToPath, URL } from 'node:url'
import fs from 'node:fs'

import { defineConfig, type Plugin } from 'vite'
import vue from '@vitejs/plugin-vue'

const mirrorDistToRootPlugin = (): Plugin => ({
  name: 'mirror-dist-to-root',
  apply: 'build',
  closeBundle() {
    const clientDist = fileURLToPath(new URL('./dist', import.meta.url))
    const rootPkg = fileURLToPath(new URL('../package.json', import.meta.url))
    const rootDist = fileURLToPath(new URL('../dist', import.meta.url))
    if (fs.existsSync(clientDist) && fs.existsSync(rootPkg)) {
      fs.rmSync(rootDist, { recursive: true, force: true })
      fs.cpSync(clientDist, rootDist, { recursive: true })
    }
  },
})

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
