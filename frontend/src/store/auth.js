import { defineStore } from 'pinia'

/* 用户系统：登录态与角色权限（学员 / 讲师 / 管理员）。
 * V2 RBAC：token 由后端 JWT 签发，前端仅存储和携带。角色来源 = JWT payload。
 */
export const useAuthStore = defineStore('auth', {
  state: () => ({
    user: null,  // { id, nickname, phone, username, role, stats }
    token: null  // JWT string
  }),
  getters: {
    isLogin: (s) => !!s.user && !!s.token,
    isAdmin: (s) => s.user?.role === '管理员',
    isLecturer: (s) => s.user?.role === '讲师'
  },
  actions: {
    /** 登录：存储后端返回的 token 和用户信息 */
    login(userData, token) {
      this.user = {
        nickname: '小明',
        avatar: null,
        role: '学员',
        stats: { lessons: 137, hours: 24.5, streak: 7 },
        ...userData
      }
      this.token = token
      localStorage.setItem('xxy_token', token)
      localStorage.setItem('xxy_user', JSON.stringify(this.user))
      return this.user
    },
    /** 退出：清除 token 和用户信息 */
    logout() {
      this.user = null
      this.token = null
      localStorage.removeItem('xxy_token')
      localStorage.removeItem('xxy_user')
    },
    /** 从 localStorage 恢复登录态（应用启动时调用） */
    restore() {
      try {
        const raw = localStorage.getItem('xxy_user')
        const token = localStorage.getItem('xxy_token')
        if (raw && token) {
          this.user = JSON.parse(raw)
          this.token = token
        }
      } catch { /* ignore */ }
    },
    /** 更新 token（用于 token 刷新，Phase 4 使用） */
    setToken(token) {
      this.token = token
      localStorage.setItem('xxy_token', token)
    }
    // switchRole() 已移除 — V2 RBAC：角色来源 = 后端 JWT，前端不可切换
  }
})