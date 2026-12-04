import { createRouter, createWebHashHistory } from 'vue-router'

const routes = [
  { path: '/', name: 'home', component: () => import('@/pages/HomeView.vue'), meta: { title: '首页', requiresAuth: false } },
  { path: '/chat', name: 'chat', component: () => import('@/pages/ChatView.vue'), meta: { title: 'AI 助理', requiresAuth: true } },
  { path: '/chat/:id', name: 'chat-session', component: () => import('@/pages/ChatView.vue'), meta: { title: 'AI 助理', requiresAuth: true } },
  { path: '/admin', name: 'admin', component: () => import('@/pages/AdminView.vue'), meta: { title: '管理后台', requiresAuth: true, roles: ['管理员'] } }
]

const router = createRouter({
  history: createWebHashHistory(),
  routes,
  scrollBehavior: () => ({ top: 0 })
})

/* V2 RBAC：全局路由守卫 */
router.beforeEach((to, from, next) => {
  // 延迟导入避免循环依赖
  import('@/store/auth.js').then(({ useAuthStore }) => {
    // 先恢复登录态（main.js 已调用 restore，这里兜底）
    const auth = useAuthStore()
    if (!auth.token && !auth.user) auth.restore()

    if (to.meta.requiresAuth && !auth.isLogin) {
      window.dispatchEvent(new CustomEvent('xxy:open-login'))
      return next({ path: '/', replace: true })
    }
    if (to.meta.roles && !to.meta.roles.includes(auth.user?.role)) {
      import('@/utils/toast.js').then(({ useToast }) => {
        useToast().show('需要管理员权限')
      })
      return next({ path: '/', replace: true })
    }
    next()
  })
})

router.afterEach((to) => {
  document.title = to.meta?.title ? `学研汇 · ${to.meta.title}` : '学研汇 · AI 学习助手'
})

export default router