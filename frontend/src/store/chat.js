import { defineStore } from 'pinia'

const LS_KEY = 'xxy_sessions'

function uid() {
  return 's' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6)
}
function nowHm() {
  return new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })
}

/* 首次进入的种子会话（含历史消息） */
function seedSessions() {
  const s1 = {
    id: uid(),
    title: 'React 学习路线',
    createdAt: '2026-12-02',
    messages: [
      { mid: uid(), role: 'user', time: nowHm(), content: '我是做 Java 后端一年的，想转 React 前端，应该先学什么？' },
      {
        mid: uid(),
        role: 'assistant',
        time: nowHm(),
        feedback: 'up',
        content:
          '## 给你的建议\n结合你的 Java 基础，可以分三步走：\n- **第 1 周**：HTML/CSS/ES6+ 语法补全（`Promise`、解构、模块化）\n- **第 2~3 周**：React 核心概念：组件、`props` / `state`、`useState` / `useEffect`\n- **第 4 周**：工程化：Vite、路由、状态管理\n\n推荐课程：\n\n::course:1::\n\n另外建议配合 [MDN Web Docs](https://developer.mozilla.org/zh-CN/) 作为字典查询。'
      }
    ]
  }
  const s2 = {
    id: uid(),
    title: '面试算法准备',
    createdAt: '2026-12-01',
    messages: [
      { mid: uid(), role: 'user', time: nowHm(), content: '还有两个月面试，算法怎么准备来得及吗？' },
      {
        mid: uid(),
        role: 'assistant',
        time: nowHm(),
        content:
          '来得及，关键是**别盲目刷**。\n1. 按题型分类突破：数组、链表、树、动态规划\n2. 每天 2~3 题，重做一遍上周的错题\n3. 面试前 2 周集中做高频题\n\n推荐课程：\n\n::course:4::\n\n如果你时间紧，可以先看 [LeetCode 热题 100](https://leetcode.cn/problem-list/78xv3kft/)。'
      }
    ]
  }
  return [s1, s2]
}

function loadFromLocal() {
  try {
    const raw = localStorage.getItem(LS_KEY)
    if (raw) {
      const arr = JSON.parse(raw)
      if (Array.isArray(arr) && arr.length) return arr
    }
  } catch {
    /* 忽略 */
  }
  return seedSessions()
}

export const useChatStore = defineStore('chat', {
  state: () => ({
    sessions: loadFromLocal(),
    activeId: null,
    streaming: false, // 流式回复进行中
    typingHint: null, // 'prepare' | 'typing' | null
    loadedOld: false, // 是否已加载下拉历史
    homePanelSessionId: null,
    courseFlags: {}, // 4.1 课程上下架状态（与聊天卡片联动）：courseId -> 'normal'|'published'|'offline'
    prefill: '' // 首页课程卡片 → 聊天页预填充的问题
  }),
  getters: {
    active: (s) => s.sessions.find((x) => x.id === s.activeId) || null,
    // 侧栏显示倒序（新会话在前）
    reversed: (s) => [...s.sessions].reverse()
  },
  actions: {
    init() {
      if (!this.activeId && this.sessions.length) this.activeId = this.sessions[0].id
      this.sessions.forEach((s) =>
        s.messages.forEach((m) => {
          if (!m.mid) m.mid = uid()
        })
      )
      this.persist()
    },
    persist() {
      try {
        localStorage.setItem(
          LS_KEY,
          JSON.stringify(
            this.sessions.map((s) => ({
              ...s,
              messages: s.messages.map((m) => ({ ...m, streaming: undefined, feedback: m.feedback || null }))
            }))
          )
        )
      } catch {
        /* 忽略 */
      }
    },
    newSession(firstMsg) {
      const s = {
        id: uid(),
        title: firstMsg ? firstMsg.slice(0, 14) + (firstMsg.length > 14 ? '…' : '') : '新对话',
        createdAt: new Date().toISOString().slice(0, 10),
        messages: []
      }
      this.sessions.unshift(s)
      this.activeId = s.id
      this.persist()
      return s
    },
    removeSession(id) {
      this.sessions = this.sessions.filter((s) => s.id !== id)
      if (this.activeId === id) this.activeId = this.sessions[0]?.id || null
      if (this.homePanelSessionId === id) this.homePanelSessionId = null
      this.persist()
    },
    appendMessage(sessionId, msg) {
      const s = this.sessions.find((x) => x.id === sessionId)
      if (!s) return null
      s.messages.push(msg)
      // 首条用户消息决定会话标题
      if (msg.role === 'user' && s.messages.filter((m) => m.role === 'user').length === 1) {
        s.title = msg.content.slice(0, 14) + (msg.content.length > 14 ? '…' : '')
      }
      return s
    },
    updateFeedback(sessionId, mid, val) {
      const s = this.sessions.find((x) => x.id === sessionId)
      if (!s) return
      const m = s.messages.find((x) => x.mid === mid)
      if (m) m.feedback = val
      this.persist()
    },
    loadOldHistory(sessionList) {
      if (this.loadedOld) return
      this.loadedOld = true
      sessionList.forEach((raw) => {
        const s = JSON.parse(JSON.stringify(raw))
        s.messages.forEach((m) => {
          m.mid = uid()
          m.time = m.time || '09:00'
        })
        this.sessions.push(s)
      })
      this.persist()
    },
    /** 4.1 管理后台修改课程上下架状态后，同步聊天卡片 */
    setCourseFlag(courseId, status) {
      this.courseFlags[courseId] = status
    }
  }
})
