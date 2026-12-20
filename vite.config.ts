import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
export default defineConfig({
  base: './',
  plugins: [react()],
  build: { target: 'chrome120', assetsInlineLimit: 135000, modulePreload: false },
  test: { include: ['tests/**/*.test.ts'] },
})
