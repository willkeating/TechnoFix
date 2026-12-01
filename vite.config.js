import { defineConfig } from 'vite'
import tailwindcss from '@tailwindcss/vite'

const apiPort = process.env.TECHNOFIX_API_PORT || '8787'
const proxy = { '/api': 'http://127.0.0.1:' + apiPort }
export default defineConfig({
  plugins: [tailwindcss()],
  server: { proxy },
  preview: { proxy },
})
