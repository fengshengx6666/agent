import { Router } from 'express'
import { difyChat } from '../services/dify.js'
import { requireAuth } from '../middleware/auth.js'

const router = Router()

/**
 * POST /api/chat/stream  — SSE 流式对话（需求 3.6，V2 RBAC：需登录）
 * body: { question, conversationId?, user?, sessionId? }
 *
 * SSE 事件：
 *   event: status  {"state":"prepare"}           准备回复（3.8）
 *   event: delta  {"delta":"增量文本"}            逐字追加
 *   event: done   {"content":"完整文本","conversationId","finish"}
 *   event: error  {"message"}
 */
router.post('/stream', requireAuth, async (req, res) => {
  const { question, conversationId, user = req.user?.nickname || 'xxy-user', sessionId } = req.body || {}
  if (!question || !String(question).trim()) {
    return res.status(400).json({ ok: false, message: 'question 不能为空' })
  }

  res.setHeader('Content-Type', 'text/event-stream')
  res.setHeader('Cache-Control', 'no-cache, no-transform')
  res.setHeader('Connection', 'keep-alive')
  res.setHeader('X-Accel-Buffering', 'no') // 关闭 nginx 缓冲
  res.flushHeaders()

  const send = (event, data) => res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`)
  const controller = new AbortController()
  // Node 18+ 中 req 'close' 在请求体读取完成时即触发（语义变更），
  // 会导致 mock 流式被立即 abort —— 必须监听 res 'close'（底层连接断开）
  res.on('close', () => controller.abort())

  send('status', { state: 'prepare' })

  try {
    let full = ''
    const { conversationId: cid, finish } = await difyChat({
      question: String(question).trim(),
      conversationId,
      user,
      signal: controller.signal,
      onChunk: (delta) => {
        full += delta
        send('delta', { delta })
      }
    })
    send('done', { content: full, conversationId: cid, finish })
  } catch (err) {
    if (err.name !== 'AbortError' && !/aborted/i.test(err.message)) {
      send('error', { message: err.message || 'AI 服务异常' })
    }
  } finally {
    res.end()
  }
})

export default router
