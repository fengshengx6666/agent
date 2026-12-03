import { useChatStore } from '@/store/chat'
import { api, streamChat } from '@/api'
import { oldSessions } from '@/data/mock'
import { buildMockReply } from '@/utils/mockAi'

const nowHm = () => new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })
const mid = () => 'm' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6)

/**
 * AI 对话核心（需求 3.1 / 3.6 / 3.7 / 3.8）：
 * - send()    多轮对话 + SSE 逐字流式输出；后端不可用时本地 Mock 流式兜底
 * - regen()   重新生成（3.5）
 * - loadOld() 下拉加载更多历史会话（3.7）
 * 状态提示 hint 放在 chat store，聊天页与首页面板同步。
 */
export function useAi() {
  const chat = useChatStore()
  let abortFn = null

  function localMockStream(msg, fullText) {
    let i = 0
    chat.typingHint = 'prepare'
    const tick = () => {
      const step = 3 + Math.floor(Math.random() * 4)
      i = Math.min(i + step, fullText.length)
      msg.content = fullText.slice(0, i)
      if (i < fullText.length) {
        chat.typingHint = 'typing'
        setTimeout(tick, 26 + Math.random() * 30)
      } else {
        msg.content = fullText
        msg.streaming = false
        chat.typingHint = null
        chat.streaming = false
        chat.persist()
        abortFn = null
      }
    }
    setTimeout(tick, 650)
  }

  async function streamAssistant(s, msg, question) {
    chat.streaming = true
    chat.typingHint = 'prepare'

    // 在线走后端 SSE（后端内部再区分真实 Dify 或 Mock 兜底）；离线走前端 Mock
    const online = await fetch('/api/health')
      .then(() => true)
      .catch(() => false)

    if (!online) {
      localMockStream(msg, buildMockReply(question))
      return
    }

    const { abort } = streamChat(
      { question, user: 'xxy-web' },
      (event, data) => {
        if (event === 'status') {
          chat.typingHint = data.state === 'prepare' ? 'prepare' : 'typing'
        } else if (event === 'delta') {
          msg.content += data.delta
          chat.typingHint = 'typing'
        } else if (event === 'done') {
          msg.streaming = false
          chat.typingHint = null
          chat.streaming = false
          abortFn = null
          chat.persist()
        } else if (event === 'error') {
          msg.content += '\n\n> ⚠️ ' + (data.message || 'AI 服务异常')
          msg.streaming = false
          chat.typingHint = null
          chat.streaming = false
          abortFn = null
        }
      }
    )
    abortFn = abort
  }

  /**
   * @param {object} opt { sessionId?, question }
   */
  async function send({ sessionId, question }) {
    if (chat.streaming || !question || !question.trim()) return

    let s = chat.sessions.find((x) => x.id === sessionId)
    if (!s) s = chat.newSession(question)
    chat.activeId = s.id

    s.messages.push({ mid: mid(), role: 'user', content: question.trim(), time: nowHm() })
    const msg = { mid: mid(), role: 'assistant', content: '', streaming: true }
    s.messages.push(msg)
    chat.persist()

    await streamAssistant(s, msg, question.trim())
  }

  /** 3.5 重新生成：移除最后一条 AI 回答，基于最近一条用户提问重新流式生成 */
  async function regen() {
    if (chat.streaming) return
    const s = chat.active
    if (!s) return
    const lastUser = [...s.messages].reverse().find((m) => m.role === 'user')
    if (!lastUser) return
    const last = s.messages[s.messages.length - 1]
    if (last && last.role === 'assistant') s.messages.pop()

    const msg = { mid: mid(), role: 'assistant', content: '', streaming: true }
    s.messages.push(msg)
    await streamAssistant(s, msg, lastUser.content)
  }

  function cancel() {
    if (abortFn) abortFn()
    const s = chat.active
    if (s) {
      const m = s.messages[s.messages.length - 1]
      if (m && m.role === 'assistant' && m.streaming) {
        m.content += '\n\n> ⏹ 已停止生成'
        m.streaming = false
        chat.persist()
      }
    }
    chat.streaming = false
    chat.typingHint = null
    abortFn = null
  }

  /** 3.7 下拉加载更多历史会话 */
  function loadOld() {
    if (chat.loadedOld) return false
    chat.loadOldHistory(oldSessions)
    return true
  }

  return { send, regen, cancel, loadOld }
}
