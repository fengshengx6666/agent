/**
 * 学研汇后端：Express + SSE
 * - /api/auth      登录（V2 RBAC：签发 JWT）
 * - /api/users     用户管理（管理员专属）
 * - /api/courses   课程 & 上下架状态
 * - /api/kb        知识库（对接 Dify，未配置时 Mock 兜底）
 * - /api/review    内容审核
 * - /api/chat/stream  AI 流式对话（SSE）
 *
 * 环境变量（可选）：
 *   JWT_SECRET     JWT 签名密钥（默认开发值）
 *   DIFY_BASE_URL  Dify 服务地址（如 https://api.dify.ai/v1 或自建 http://host/v1）
 *   DIFY_API_KEY   Dify 应用 API Key
 *   DIFY_DATASET_ID 知识库 dataset id（可选，用于知识库同步演示）
 * 未配置时所有 AI 回复走本地 Mock（services/mockAi.js）。
 */
import express from 'express'
import cors from 'cors'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import authRoutes from './routes/auth.js'
import userRoutes from './routes/users.js'
import courseRoutes from './routes/courses.js'
import kbRoutes from './routes/kb.js'
import reviewRoutes from './routes/review.js'
import chatRoutes from './routes/chat.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const app = express()
const PORT = process.env.PORT || 3001

app.use(cors())
app.use(express.json({ limit: '1mb' }))

app.get('/api/health', (req, res) => res.json({ ok: true, dify: !!process.env.DIFY_API_KEY }))
app.use('/api/auth', authRoutes)
app.use('/api/users', userRoutes)
app.use('/api/courses', courseRoutes)
app.use('/api/kb', kbRoutes)
app.use('/api/review', reviewRoutes)
app.use('/api/chat', chatRoutes)

// 静态托管前端构建产物（可选：生产模式）
const dist = path.resolve(__dirname, '../../frontend/dist')
app.use(express.static(dist))
app.get(/^\/(?!api\/).*/, (req, res, next) => {
  res.sendFile(path.join(dist, 'index.html'), (err) => err && next())
})

app.listen(PORT, () => {
  console.log(`[xxy-backend] http://localhost:${PORT}`)
  console.log(process.env.DIFY_API_KEY
    ? '[xxy-backend] Dify 已配置，AI 走真实接口'
    : '[xxy-backend] 未配置 DIFY_API_KEY，AI 回复使用本地 Mock 兜底')
})
