<script setup>
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '@/store/auth'
import { useChatStore } from '@/store/chat'
import { courses } from '@/data/mock'
import { useToast } from '@/utils/toast'

const router = useRouter()
const auth = useAuthStore()
const chat = useChatStore()
const toast = useToast()

const stats = computed(() =>
  auth.isLogin
    ? auth.user.stats || { lessons: 0, hours: 0, streak: '—' }
    : { lessons: 0, hours: 0, streak: '—' }
)

function openAi() {
  router.push('/chat')
}
function openPanel() {
  // 2.3 嵌入式聊天面板由 App 层的 HomePanel 控制，这里通过自定义事件触发
  window.dispatchEvent(new CustomEvent('xxy:open-panel'))
}
function openCommunity() {
  toast.show('演示：问答社区模块（可在此基础上扩展）')
}
function courseClick(cid) {
  const c = courses.find((x) => x.id === Number(cid))
  chat.prefill = c ? `怎么学「${c.short}」比较好？` : ''
  router.push('/chat')
}
</script>

<!-- 2.1 学习进度概览 + 2.2 快捷入口 -->
<template>
  <div class="page home-page">
    <div class="home-grid">
      <div class="card stat-card">
        <div class="greeting">
          <div>
            <h1>{{ auth.isLogin ? '你好，' + auth.user.nickname : 'Hi，先登录吧' }}</h1>
            <p>{{ auth.isLogin ? auth.user.role + ' · ' + (auth.user.phone || auth.user.username || '已登录') : '登录后可同步学习数据' }}</p>
          </div>
          <div class="stat-numbers">
            <div><b>{{ stats.lessons }}</b><span>课时已完成</span></div>
            <div><b>{{ stats.hours }}</b><span>学习小时</span></div>
            <div><b>{{ stats.streak }}</b><span>连续打卡</span></div>
          </div>
        </div>
      </div>

      <div class="card quick-card">
        <h2>⚡ 快捷入口</h2>
        <div class="quick-items">
          <button class="quick" @click="openAi">🤖 打开 AI 助理<small>课程推荐 · 学习答疑</small></button>
          <button class="quick" @click="openPanel">💬 快速提问<small>嵌入式面板即时回答</small></button>
          <button class="quick" @click="openCommunity">🏘️ 问答社区<small>和学员一起讨论</small></button>
        </div>
      </div>

      <div class="card courses-card">
        <div class="card-head">
          <h2>📚 我的课程</h2>
          <span class="sub">点击课程可让 AI 推荐学习路线</span>
        </div>
        <div class="course-grid">
          <div
            v-for="c in courses"
            :key="c.id"
            class="course-tile"
            :style="{ background: c.gradient }"
            @click="courseClick(c.id)"
          >
            <div class="ct-emoji">{{ c.emoji }}</div>
            <div class="ct-title">{{ c.title }}</div>
            <div class="ct-meta">{{ c.category }} · {{ c.lessons }} 课时 · {{ c.free ? '免费' : '¥' + c.price }}</div>
            <div class="ct-progress"><div class="ct-bar" :style="{ width: c.progress + '%' }"></div></div>
            <div class="ct-pct">{{ c.progress }}% 已学</div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.home-page { max-width: 1180px; }
.home-grid { display: grid; gap: 16px; grid-template-columns: 1.4fr 1fr; }
.stat-card {
  grid-row: span 2; background: var(--grad); color: #fff; border: none;
  position: relative; overflow: hidden;
}
.stat-card::after {
  content: ''; position: absolute; right: -60px; top: -60px;
  width: 220px; height: 220px; border-radius: 50%;
  background: rgba(255, 255, 255, .12);
}
.greeting { display: flex; justify-content: space-between; align-items: flex-end; gap: 12px; flex-wrap: wrap; }
.greeting h1 { font-size: 24px; }
.greeting p { opacity: .85; font-size: 13px; margin-top: 6px; }
.stat-numbers { display: flex; gap: 26px; }
.stat-numbers b { display: block; font-size: 26px; }
.stat-numbers span { font-size: 12px; opacity: .8; }

.quick-card h2, .courses-card h2 { color: var(--ink); font-size: 16px; margin-bottom: 10px; }
.quick-items { display: flex; flex-direction: column; gap: 10px; }
.quick {
  border: 1px solid var(--line); background: #fafbfe; border-radius: 12px;
  padding: 12px; text-align: left; cursor: pointer; font-size: 14px; font-weight: 700;
  display: flex; flex-direction: column; gap: 3px; transition: .15s;
}
.quick small { color: var(--muted); font-weight: 400; }
.quick:hover { border-color: var(--brand); transform: translateX(2px); }

.courses-card { grid-column: 2; }
.card-head { display: flex; align-items: baseline; justify-content: space-between; gap: 10px; margin-bottom: 12px; }
.card-head h2 { margin: 0; }
.course-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
.course-tile {
  border-radius: 12px; padding: 14px; color: #fff; cursor: pointer; transition: .18s;
  min-height: 130px; display: flex; flex-direction: column; gap: 6px;
}
.course-tile:hover { transform: translateY(-3px); box-shadow: 0 12px 24px rgba(0,0,0,.18); }
.ct-emoji { font-size: 26px; }
.ct-title { font-weight: 800; font-size: 14px; line-height: 1.35; }
.ct-meta { font-size: 11px; opacity: .9; }
.ct-progress { height: 5px; background: rgba(255,255,255,.3); border-radius: 99px; margin-top: auto; overflow: hidden; }
.ct-bar { height: 100%; background: #fff; border-radius: 99px; }
.ct-pct { font-size: 11px; opacity: .9; }

@media (max-width: 860px) {
  .home-grid { grid-template-columns: 1fr; }
  .stat-card, .courses-card { grid-row: auto; grid-column: auto; }
  .course-grid { grid-template-columns: 1fr; }
}
</style>
