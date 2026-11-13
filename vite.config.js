import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// base './' keeps cap.glb and draco/ resolving next to the page wherever it is hosted (Shopify assets, a subpath, a CDN).
export default defineConfig({ base: './', plugins: [react()] })
