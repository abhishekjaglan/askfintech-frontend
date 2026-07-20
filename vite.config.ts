import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    host: true
  },
  preview: {
    port: 4173,
    allowedHosts: ['localhost', 'gassist-dev.ncratleos.com', 'g-assist-ui.niceocean-e3ffc8b2.eastus.azurecontainerapps.io', 'askfinancetech.ncratleos.com']
  },
  // test: {
  //   globals: true,
  //   environment: 'jsdom',
  //   setupFiles: './src/__tests__/setup.ts',
  //   include: ['src/**/*.{test,spec}.{ts,tsx}'],
  //   exclude: ['node_modules', 'build'],
  //   coverage: {
  //     provider: 'v8',
  //     reporter: ['text', 'lcov'],
  //     include: ['src/**/*.{ts,tsx}'],
  //     exclude: ['src/__tests__/**', 'src/main.tsx', 'src/vite-env.d.ts'],
  //   },
  // },
})
