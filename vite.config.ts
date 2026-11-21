import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { readFileSync } from 'node:fs'

// Preview the same header policy that is reviewed for Vercel deployment.
const deployment = JSON.parse(readFileSync(new URL('./vercel.json', import.meta.url), 'utf8'))
const previewHeaders = Object.fromEntries(deployment.headers[0].headers.map((h: { key: string; value: string }) => [h.key, h.value]))

// https://vite.dev/config/
export default defineConfig({
    server: {
        host: true, // hoặc '0.0.0.0'
        port: 5173,
    },
  plugins: [react()],
  preview: { headers: previewHeaders },
})
