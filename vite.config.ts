import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  base: './',
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
    // WebOS Chromium is older — target a conservative baseline
    target: 'chrome87',
  },
  server: {
    proxy: {
      '/pairing':  { target: 'https://75zxe2fmp5.execute-api.us-east-1.amazonaws.com', changeOrigin: true },
      '/device':   { target: 'https://75zxe2fmp5.execute-api.us-east-1.amazonaws.com', changeOrigin: true },
    },
  },
})
