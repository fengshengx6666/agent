import { createRouter, createWebHashHistory } from 'vue-router'

const routes = [
  { path: '/', name: 'home', component: () => import('@/pages/HomeView.vue'), meta: { title: '首页' } },
  { path: '/chat', name: 'chat', component: () => import('@/pages/ChatView.vue'), meta: { title: 'AI 助理' } },
  { path: '/chat/:id', name: 'chat-session', component: () => import('@/pages/ChatView.vue'), meta: { title: 'AI 助理' } },
  { path: '/admin', name: 'admin', component: () => import('@/pages/AdminView.vue'), meta: { title: '管理后台' } }
]

const router = createRouter({
  history: createWebHashHistory(),
  routes,
  scrollBehavior: () => ({ top: 0 })
})

router.afterEach((to) => {
  document.title = to.meta?.title ? `学研汇 · ${to.meta.title}` : '学研汇 · AI 学习助手'
})

export default router
