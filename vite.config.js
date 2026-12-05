import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { readFileSync, writeFileSync, existsSync } from 'node:fs'

const root = path.dirname(fileURLToPath(import.meta.url))
const BOOT_DEV = '/src/koffice3d/boot.js'
const BOOT_BUILD = './assets/koffice3d.js'

function koffice3dBootPath() {
  return {
    name: 'koffice3d-boot-path',
    writeBundle(options) {
      const dir = options.dir || path.join(root, 'dist')
      const htmlPath = path.join(dir, '950157-dashboard.html')
      if (!existsSync(htmlPath)) return
      let html = readFileSync(htmlPath, 'utf8')
      if (!html.includes(BOOT_DEV)) return
      html = html.replaceAll(`src="${BOOT_DEV}"`, `src="${BOOT_BUILD}"`)
      writeFileSync(htmlPath, html)
    },
  }
}

export default defineConfig(({ command }) => ({
  plugins: [react(), koffice3dBootPath()],
  base: command === 'build' ? '/hy-hub/' : '/',
  build: {
    rollupOptions: {
      input: {
        main: path.join(root, 'index.html'),
        koffice3d: path.join(root, 'src/koffice3d/boot.js'),
      },
      output: {
        entryFileNames: (c) => c.name === 'koffice3d' ? 'assets/koffice3d.js' : 'assets/[name]-[hash].js',
        chunkFileNames: 'assets/[name]-[hash].js',
        assetFileNames: 'assets/[name]-[hash][extname]',
      },
    },
  },
}))
