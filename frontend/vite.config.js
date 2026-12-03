import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import path from 'node:path'

export default defineConfig({
  plugins: [vue()],
  resolve: {
    alias: { '@': path.resolve(__dirname, 'src') }
  },
  server: {
    port: 5173,
    proxy: {
      // 开发环境把 /api 转发到 Node 后端
      '/api': {
        target: 'http://localhost:3001',
        changeOrigin: true
      },
      // SSE 流式接口不能缓冲
      '/api/stream': {
        target: 'http://localhost:3001',
        changeOrigin: true,
        // 保持长连接
        timeout: 0,
        proxyTimeout: 0
      }
    }
  }
})
