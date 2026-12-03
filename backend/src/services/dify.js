/**
 * Dify 对话服务：
 * - 配置了 DIFY_BASE_URL + DIFY_API_KEY 时，调用 Dify 的 /chat-messages（streaming）
 * - 否则降级到本地 Mock（mockAi.buildMockReply）
 *
 * 输出统一为逐块文本（chunk），供 chat.js 路由以 SSE 转发给前端。
 */
import { buildMockReply } from './mockAi.js'

const BASE = process.env.DIFY_BASE_URL || ''
const KEY = process.env.DIFY_API_KEY || ''
const CONVERSATION_TTL = 24 * 60 * 60 // 秒

export const difyConfigured = () => !!(BASE && KEY)

/**
 * 流式提问。onChunk(text) 逐块回调；返回 { conversationId, finish }
 */
export async function difyChat({ question, conversationId, user, onChunk, signal }) {
  if (!difyConfigured()) {
    // Mock 兜底：模拟"准备回复"延迟 + 逐字流式（onChunk 收到的是增量文本）
    const full = buildMockReply(question)
    await sleep(650, signal)
    let i = 0
    while (i < full.length) {
      const step = 3 + Math.floor(Math.random() * 4)
      const next = Math.min(i + step, full.length)
      onChunk(full.slice(i, next))
      i = next
      await sleep(26 + Math.random() * 30, signal)
    }
    return { conversationId: conversationId || 'mock-' + Date.now(), finish: 'stop' }
  }

  const url = BASE.replace(/\/$/, '') + '/chat-messages'
  const resp = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${KEY}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      inputs: {},
      query: question,
      response_mode: 'streaming',
      conversation_id: conversationId || undefined,
      user
    }),
    signal
  })
  if (!resp.ok) {
    throw new Error(`Dify 请求失败 ${resp.status}: ${await resp.text()}`)
  }

  // Dify SSE：每行 `data: {...}`，event=message 的 answer 是增量文本
  const reader = resp.body.getReader()
  const decoder = new TextDecoder()
  let buf = ''
  let lastId = ''
  let finish = 'stop'
  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    buf += decoder.decode(value, { stream: true })
    const lines = buf.split('\n')
    buf = lines.pop() || ''
    for (const line of lines) {
      const s = line.trim()
      if (!s.startsWith('data:')) continue
      let data
      try {
        data = JSON.parse(s.slice(5).trim())
      } catch {
        continue
      }
      if (data.event === 'message') {
        lastId = data.id
        onChunk(data.answer || '')
      } else if (data.event === 'message_end') {
        finish = data.finish_reason || 'stop'
      } else if (data.event === 'error') {
        throw new Error(data.message || 'Dify 返回错误')
      }
    }
  }
  return { conversationId: lastId || conversationId, finish }
}

function sleep(ms, signal) {
  return new Promise((resolve, reject) => {
    const t = setTimeout(resolve, ms)
    signal?.addEventListener('abort', () => {
      clearTimeout(t)
      reject(new Error('aborted'))
    })
  })
}
