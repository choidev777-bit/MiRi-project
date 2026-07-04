/// <reference types="vite/client" />

// 빌드 시점에 vite.config의 define으로 주입되는 배포 버전(Vercel commit SHA 등, 로컬은 'dev').
declare const __APP_VERSION__: string
