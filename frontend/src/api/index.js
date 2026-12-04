/**
 * 后端 API 客户端。
 * 开发环境经 Vite 代理 /api → http://localhost:3001
 * 后端不可用时各方法返回 { offline: true }，页面降级为本地 Mock（见 composables/useAi.js）。
 *
 * V2 RBAC：所有请求自动携带 Authorization: Bearer <token>。
 * 401 响应 → 清除登录态 + 弹出登录弹窗。
 */
const BASE = '/api'

/** 从 localStorage 读取 token（避免循环依赖 Pinia store） */
function getToken() {
  return localStorage.getItem('xxy_token') || null
}

/** 弹出登录弹窗 */
function triggerLogin() {
  window.dispatchEvent(new CustomEvent('xxy:open-login'))
}

async function req(path, options = {}) {
  const headers = { ...(options.body ? { 'Content-Type': 'application/json' } : {}) }
  const token = getToken()
  if (token) headers['Authorization'] = `Bearer ${token}`

  try {
    const res = await fetch(BASE + path, {
      method: options.method || 'GET',
      headers,
      body: options.body ? JSON.stringify(options.body) : undefined
    })
    const data = await res.json().catch(() => ({}))
    if (res.status === 401) {
      // 全局 401 拦截：清除登录态 → 弹出登录弹窗
      localStorage.removeItem('xxy_token')
      localStorage.removeItem('xxy_user')
      import('@/store/auth').then(({ useAuthStore }) => useAuthStore().logout()).catch(() => {})
      triggerLogin()
      return { ok: false, message: data.message || '未登录', unauthorized: true }
    }
    if (!res.ok) throw new Error(data.message || `HTTP ${res.status}`)
    return data
  } catch (e) {
    if (e.message === 'Failed to fetch') return { offline: true }
    throw e
  }
}

export const api = {
  login: (payload) => req('/auth/login', { method: 'POST', body: payload }),
  me: () => req('/auth/me'),
  courses: () => req('/courses'),
  setCourseFlag: (id, status) => req(`/courses/${id}/flag`, { method: 'POST', body: { status } }),
  kbList: () => req('/kb'),
  kbCreate: (name) => req('/kb', { method: 'POST', body: { name } }),
  kbSync: (id) => req(`/kb/${id}/sync`, { method: 'POST' }),
  reviewList: () => req('/review'),
  reviewDecide: (id, pass) => req(`/review/${id}/decision`, { method: 'POST', body: { pass } }),
  /* V2 RBAC：用户管理 */
  users: () => req('/users'),
  setUserRole: (id, role) => req(`/users/${id}/role`, { method: 'POST', body: { role } }),
  toggleUserDisable: (id) => req(`/users/${id}/disable`, { method: 'POST' }),
  /* FR-06：讲师我的课程（owner-scoped） */
  createCourse: (payload) => req('/courses', { method: 'POST', body: payload }),
  updateCourse: (id, payload) => req(`/courses/${id}`, { method: 'POST', body: payload })
}

/**
 * SSE 流式对话（fetch + ReadableStream，支持 POST 参数与 AbortController）。
 * 携带 token 用于后端鉴权。
 */
export function streamChat({ question, conversationId, user, signal }, onEvent) {
  const controller = new AbortController()
  const combined = new AbortController()
  const onAbort = () => combined.abort()
  signal?.addEventListener('abort', onAbort)
  controller.signal.addEventListener('abort', () => combined.abort())

  const headers = { 'Content-Type': 'application/json' }
  const token = getToken()
  if (token) headers['Authorization'] = `Bearer ${token}`

  const promise = (async () => {
    try {
      const res = await fetch(BASE + '/chat/stream', {
        method: 'POST',
        headers,
        body: JSON.stringify({ question, conversationId, user: user || 'xxy-web' }),
        signal: combined.signal
      })
      if (!res.ok || !res.body) {
        if (res.status === 401) {
          localStorage.removeItem('xxy_token')
          localStorage.removeItem('xxy_user')
          import('@/store/auth').then(({ useAuthStore }) => useAuthStore().logout()).catch(() => {})
          triggerLogin()
          throw new Error('登录已失效，请重新登录')
        }
        const err = await res.json().catch(() => ({}))
        throw new Error(err.message || `HTTP ${res.status}`)
      }

      const reader = res.body.getReader()
      const decoder = new TextDecoder()
      let buf = ''
      let currentEvent = 'message'
      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        buf += decoder.decode(value, { stream: true })
        const lines = buf.split('\n')
        buf = lines.pop() || ''
        for (const line of lines) {
          const s = line.trim()
          if (s === '') { currentEvent = 'message'; continue }
          if (s.startsWith('event:')) {
            currentEvent = s.slice(6).trim()
            continue
          }
          if (s.startsWith('data:')) {
            let data
            try { data = JSON.parse(s.slice(5).trim()) } catch { continue }
            onEvent?.(currentEvent, data)
          }
        }
      }
    } catch (e) {
      if (e.name !== 'AbortError') onEvent?.('error', { message: e.message || '网络异常' })
    }
  })()
  return { abort: () => controller.abort(), promise }
}