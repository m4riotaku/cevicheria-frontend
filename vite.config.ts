import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// En desarrollo, /api se redirige al backend (por defecto la VPS) para evitar CORS.
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const target = env.API_PROXY_TARGET || 'https://cevicherias.spring.informaticapp.com'
  return {
    plugins: [react(), tailwindcss()],
    // Las librerías van aparte: al publicar una versión nueva, el navegador solo baja lo que cambió.
    build: { rolldownOptions: { output: { codeSplitting: { groups: [{ name: 'react', test: /node_modules[\\/](react|react-dom|react-router|react-router-dom|scheduler)[\\/]/ }, { name: 'librerias', test: /node_modules[\\/](motion|framer-motion|motion-dom|motion-utils|@tanstack|sonner)[\\/]/ }] } } } },
    server: {
      port: 5173,
      proxy: {
        '/api': { target, changeOrigin: true, secure: true },
      },
    },
  }
})
