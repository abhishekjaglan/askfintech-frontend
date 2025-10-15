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
    allowedHosts: ['localhost', 'gassist-dev.ncratleos.com', 'g-assist-ui.niceocean-e3ffc8b2.eastus.azurecontainerapps.io']
  }
})
