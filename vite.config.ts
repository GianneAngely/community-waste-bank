import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  base: './', // works from any folder, including GitHub Pages
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg'],
      workbox: { globPatterns: ['**/*.{js,css,html,svg,png,webp,woff2}'] },
      manifest: {
        name: 'Community Waste Bank',
        short_name: 'Waste Bank',
        description: 'A savings account for recyclables, kept offline.',
        theme_color: '#e8960c',
        background_color: '#e8960c',
        display: 'standalone',
        start_url: './',
        categories: ['finance', 'productivity'],
        shortcuts: [{ name: 'Weigh in', url: './#/weigh-in', icons: [{ src: 'icon-192.png', sizes: '192x192' }] }],
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
})
