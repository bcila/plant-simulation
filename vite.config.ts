import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  build: {
    // Three.js tek başına büyük bir paket; uyarı eşiğini gerçekçi tutuyoruz.
    chunkSizeWarningLimit: 700,
    rolldownOptions: {
      output: {
        manualChunks: (id: string) =>
          id.includes('node_modules/three') || id.includes('node_modules/@types/three')
            ? 'three'
            : undefined,
      },
    },
  },
})
