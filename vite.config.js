import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

// go-zero 后端地址（exam 服务 make run 默认监听 :8080）
const API_TARGET = process.env.VITE_API_TARGET || 'http://127.0.0.1:8080'

export default defineConfig({
  plugins: [vue()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url))
    }
  },
  server: {
    port: 5180,
    open: true,
    // 同源转发，绕开跨域：前端请求 /api/v1/* → 后端 :8080/api/v1/*，后端无需配 CORS
    proxy: {
      '/api': { target: API_TARGET, changeOrigin: true }
    }
  }
})
