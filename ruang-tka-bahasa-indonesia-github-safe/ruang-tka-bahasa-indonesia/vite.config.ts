import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Ubah nama repository di bawah bila repository GitHub Anda berbeda.
export default defineConfig({
  plugins: [react()],
  base: '/ruang-tka-bahasa-indonesia/',
  build: { outDir: 'dist', sourcemap: false }
})
