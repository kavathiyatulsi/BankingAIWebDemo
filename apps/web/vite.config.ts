import { resolve } from 'node:path'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

const workspaceRoot = resolve(import.meta.dirname, '../..')

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, workspaceRoot, '')
  const apiPort = process.env.API_PORT || env.API_PORT || '3001'

  return {
    envDir: workspaceRoot,
    plugins: [react()],
    server: {
      port: Number(process.env.WEB_PORT || env.WEB_PORT || '5173'),
      strictPort: true,
      proxy: {
        '/api': {
          target: `http://localhost:${apiPort}`,
          changeOrigin: true,
        },
      },
    },
  }
})
