import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

const manualChunks = (id) => {
  if (!id.includes('node_modules')) return undefined
  if (id.includes('firebase')) return 'vendor-firebase'
  if (id.includes('framer-motion')) return 'vendor-motion'
  if (id.includes('gsap') || id.includes('lenis')) return 'vendor-anim'
  if (id.includes('xlsx')) return 'vendor-xlsx'
  if (id.includes('jspdf') || id.includes('html2canvas')) return 'vendor-pdf'
  if (id.includes('lucide-react')) return 'vendor-icons'
  if (id.includes('react-dom') || id.includes('react-router') || /node_modules[\\/]react[\\/]/.test(id)) {
    return 'vendor-react'
  }
  return undefined
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5175,
    host: true,
    strictPort: true,
  },
  build: {
    outDir: 'dist',
    sourcemap: false,
    chunkSizeWarningLimit: 900,
    rollupOptions: {
      output: {
        manualChunks,
      },
    },
  },
})
