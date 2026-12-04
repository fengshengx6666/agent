<script setup>
import { computed, ref, onMounted, onBeforeUnmount } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '@/store/auth'
import { useChatStore } from '@/store/chat'
import { useToast } from '@/utils/toast'
import LoginModal from '@/components/LoginModal.vue'
import Toast from '@/components/Toast.vue'
import HomePanel from '@/components/HomePanel.vue'

const router = useRouter()
const auth = useAuthStore()
const chat = useChatStore()
chat.init()

const toast = useToast()
const loginVisible = ref(false)

const tabs = [
  { name: 'home', label: '首页', path: '/' },
  { name: 'chat', label: 'AI 助理', path: '/chat' },
  { name: 'admin', label: '管理后台', path: '/admin' }
]

const activeTab = computed(() => {
  const n = router.currentRoute.value.name
  return n === 'chat' ? 'chat' : n === 'admin' ? 'admin' : 'home'
})

function go(path) {
  router.push(path)
}

function newChat() {
  chat.newSession()
  router.push('/chat')
}

function openLogin() {
  loginVisible.value = true
}

/** V2 RBAC：全局登录弹窗事件（路由守卫 401 / API 拦截触发） */
function onOpenLogin() {
  loginVisible.value = true
}
onMounted(() => window.addEventListener('xxy:open-login', onOpenLogin))
onBeforeUnmount(() => window.removeEventListener('xxy:open-login', onOpenLogin))
</script>

<template>
  <header class="topbar">
    <div class="topbar-left">
      <div class="logo">🎓 学研汇</div>
      <nav class="nav-tabs">
        <button
          v-for="t in tabs"
          :key="t.name"
          class="tab"
          :class="{ active: activeTab === t.name }"
          @click="go(t.path)"
        >
          {{ t.label }}
        </button>
      </nav>
    </div>
    <div class="topbar-right">
      <button class="btn-ghost" @click="newChat">＋ 新对话</button>
      <!-- 1.3 个人中心（角色来源 = JWT，前端不可切换） -->
      <div v-if="auth.isLogin" class="avatar-box">
        <div class="avatar">{{ auth.user.nickname[0] }}</div>
        <span class="role-tag">{{ auth.user.role }}</span>
      </div>
      <button v-else class="btn-ghost" @click="openLogin">登录 / 注册</button>
    </div>
  </header>

  <main class="layout">
    <router-view />
  </main>

  <!-- 2.2/2.3 快捷入口 + 嵌入式快速提问面板 -->
  <HomePanel />

  <LoginModal v-model="loginVisible" />
  <Toast :visible="toast.visible" :text="toast.text" />
</template>
