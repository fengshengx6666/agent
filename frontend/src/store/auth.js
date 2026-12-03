import { defineStore } from 'pinia'

/* 用户系统：登录态与角色权限（学员 / 讲师 / 管理员） */
export const useAuthStore = defineStore('auth', {
  state: () => ({
    user: null // { phone, username, nickname, avatar, role, stats }
  }),
  getters: {
    isLogin: (s) => !!s.user,
    isAdmin: (s) => s.user?.role === '管理员',
    isLecturer: (s) => s.user?.role === '讲师'
  },
  actions: {
    login(payload) {
      this.user = {
        nickname: '小明',
        avatar: null,
        role: '学员',
        stats: { lessons: 137, hours: 24.5, streak: 7 },
        ...payload
      }
      return this.user
    },
    logout() {
      this.user = null
    },
    switchRole() {
      if (!this.user) return
      const order = ['学员', '讲师', '管理员']
      this.user.role = order[(order.indexOf(this.user.role) + 1) % 3]
    }
  }
})
