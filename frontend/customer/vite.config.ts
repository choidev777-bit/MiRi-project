import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'
import path from 'path'

// 배포 버전 식별(Vercel 빌드 env). 로컬/미설정이면 'dev'.
const appVersion = process.env.VERCEL_GIT_COMMIT_SHA || process.env.VERCEL_DEPLOYMENT_ID || 'dev'

// 런타임 버전 체크용 /version.json 방출(빌드 산출물, precache 제외).
const emitVersion: Plugin = {
  name: 'miri-emit-version',
  apply: 'build',
  generateBundle() {
    this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ version: appVersion }) })
  },
}

export default defineConfig({
  define: {
    __APP_VERSION__: JSON.stringify(appVersion),
  },
  plugins: [
    react(),
    tailwindcss(),
    emitVersion,
    VitePWA({
      registerType: 'autoUpdate',
      manifest: {
        name: '미리 - 사장님 가게 도우미',
        short_name: '미리',
        description: '사장님 가게 상황을 미리 알려드려요',
        theme_color: '#ffffff',
        background_color: '#ffffff',
        display: 'standalone',
        orientation: 'portrait',
        start_url: '/',
        icons: [
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
        ],
      },
      workbox: {
        // version.json은 precache 금지 — 항상 최신 배포 버전을 확인해야 함
        globIgnores: ['**/version.json'],
        // 금융 민감정보 API + 버전 파일: Network Only (서비스워커 캐시 금지 - SYS-03)
        runtimeCaching: [
          { urlPattern: /\/version\.json$/, handler: 'NetworkOnly' },
          {
            urlPattern: /\/api\//,
            handler: 'NetworkOnly',
          },
        ],
      },
    }),
  ],
  resolve: {
    alias: { '@': path.resolve(__dirname, './src') },
  },
})
