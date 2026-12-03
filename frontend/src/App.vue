<script setup>
import { computed, ref } from 'vue'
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

function switchRole() {
  auth.switchRole()
  toast.show(`已切换为「${auth.user.role}」视角（演示）`)
}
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
      <!-- 1.3 个人中心 + 1.4 角色权限 -->
      <div v-if="auth.isLogin" class="avatar-box">
        <div class="avatar">{{ auth.user.nickname[0] }}</div>
        <div class="role-select">
          <span class="role-tag">{{ auth.user.role }}</span>
          <button class="role-swap" title="演示：切换角色" @click="switchRole">⇄</button>
        </div>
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
