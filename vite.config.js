import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { pwa } from './scripts/pwa-plugin.js'

export default defineConfig({
  plugins: [react(), pwa()],
  build: { target: 'es2022', cssCodeSplit: false, assetsInlineLimit: 0 },
  test: { environment: 'jsdom', include: ['src/**/*.test.js'] },
})
