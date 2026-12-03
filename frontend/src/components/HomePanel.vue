<script setup>
import { ref, computed, onMounted, onBeforeUnmount } from 'vue'
import { useChatStore } from '@/store/chat'
import { useAi } from '@/composables/useAi'
import { useToast } from '@/utils/toast'
import { hotQuestions, suggestPool } from '@/data/mock'
import MessageItem from '@/components/MessageItem.vue'

/**
 * 2.3 首页嵌入式聊天面板（右下角抽屉）
 * 与主聊天页共用会话数据与流式输出（useAi），状态实时同步。
 */
const chat = useChatStore()
const { hint, send, cancel, loadOld } = useAi()
const toast = useToast()

const open = ref(false)
const input = ref('')
const suggestShow = ref(false)

function onOpenPanel() {
  open.value = true
}
function onPrefill(e) {
  input.value = e.detail || ''
  open.value = true
}
onMounted(() => {
  window.addEventListener('xxy:open-panel', onOpenPanel)
  window.addEventListener('xxy:prefill', onPrefill)
})
onBeforeUnmount(() => {
  window.removeEventListener('xxy:open-panel', onOpenPanel)
  window.removeEventListener('xxy:prefill', onPrefill)
})

const session = computed(() => chat.active)

const suggestions = computed(() => {
  const kw = input.value.trim().toLowerCase()
  if (!kw) return []
  return suggestPool.filter((s) => s.toLowerCase().includes(kw)).slice(0, 5)
})

function close() {
  open.value = false
}

async function panelSend() {
  const text = input.value.trim()
  if (!text || chat.streaming) return
  input.value = ''
  suggestShow.value = false
  await send({ sessionId: session.value?.id, question: text })
}

function onKeydown(e) {
  if (e.key === 'Enter' && !e.isComposing) {
    e.preventDefault()
    panelSend()
  }
}

function fill(q) {
  input.value = q
}

const hintVisible = computed(() => !!hint.value)
const hintText = computed(() => (hint.value === 'prepare' ? 'AI 正在准备回复…' : 'AI 正在回复…'))
</script>

<template>
  <button v-if="!open" class="fab" title="快速提问" @click="open = true">
    🤖<span class="fab-badge">AI</span>
  </button>

  <aside v-if="open" class="home-panel">
    <div class="hp-head">
      <b>💬 快速提问</b>
      <span class="sub hp-sess">{{ session?.title || '新对话' }}</span>
      <button @click="close">✕</button>
    </div>

    <div class="hp-body">
      <MessageItem
        v-for="m in session?.messages || []"
        :key="m.mid"
        :msg="m"
        :session-id="session?.id"
        course-flag="normal"
        compact
        @copy="() => toast.show('回答已复制（演示）')"
        @course-click="() => {}"
      />
      <div v-if="!session?.messages?.length" class="hp-empty">
        试试热门问题，或直接输入 👇
      </div>
    </div>

    <div v-if="hintVisible" class="hp-hint">{{ hintText }}</div>
    <button v-if="chat.streaming" class="hp-cancel" @click="cancel()">⏹ 停止生成</button>

    <button v-if="!chat.loadedOld" class="panel-more" @click="loadOld()">⌄ 加载更多历史会话</button>

    <div class="hp-hot">
      <span class="ph-label">试试问：</span>
      <button v-for="q in hotQuestions.slice(0, 3)" :key="q" class="hot-q small" @click="fill(q)">
        {{ q }}
      </button>
    </div>

    <div class="hp-input">
      <div v-if="suggestShow && suggestions.length" class="suggest-list">
        <div v-for="s in suggestions" :key="s" class="sg-item" @mousedown.prevent="input = s">
          <span class="sg-icon">{{ /？$/.test(s) ? '💬 问题' : '📦 课程' }}</span>
          <span>{{ s }}</span>
        </div>
      </div>
      <input
        v-model="input"
        placeholder="输入问题…"
        @keydown="onKeydown"
        @input="suggestShow = true"
        @blur="suggestShow = false"
      />
      <button class="send-btn" :disabled="chat.streaming || !input.trim()" @click="panelSend">↑</button>
    </div>
  </aside>
</template>

<style scoped>
.fab {
  position: fixed; right: 26px; bottom: 26px; z-index: 60;
  width: 58px; height: 58px; border-radius: 50%; border: none;
  background: var(--grad); color: #fff; font-size: 24px; cursor: pointer;
  box-shadow: 0 10px 26px rgba(79, 110, 247, .45);
  display: grid; place-items: center;
}
.fab:hover { transform: scale(1.05); }
.fab-badge {
  position: absolute; top: -4px; right: -6px; font-size: 9px;
  background: #ff5958; color: #fff; padding: 2px 6px; border-radius: 99px; font-weight: 800;
}

.home-panel {
  position: fixed; right: 26px; bottom: 26px; z-index: 60;
  width: 340px; height: 500px; max-height: calc(100vh - 60px);
  background: var(--card); border-radius: 18px;
  box-shadow: 0 18px 50px rgba(31,36,48,.25);
  display: flex; flex-direction: column; overflow: hidden;
  border: 1px solid var(--line);
  animation: rise .18s;
}
@keyframes rise { from { opacity: 0; transform: translateY(14px); } }

.hp-head {
  display: flex; align-items: center; gap: 10px;
  padding: 12px 14px; border-bottom: 1px solid var(--line); font-size: 14px;
}
.hp-sess { flex: 1; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.hp-head button { border: none; background: none; cursor: pointer; color: var(--muted); font-size: 13px; }

.hp-body { flex: 1; overflow-y: auto; padding: 12px; }
.hp-body .msg { margin-bottom: 12px; }
.hp-body .msg-bubble { font-size: 13px; padding: 9px 11px; }
.hp-empty { text-align: center; color: var(--muted); font-size: 12px; padding: 30px 0; }

.hp-hint {
  font-size: 12px; color: var(--muted); padding: 0 14px 6px;
  display: flex; align-items: center; gap: 6px;
}
.hp-hint::before { content: ''; width: 8px; height: 8px; border-radius: 50%; background: var(--brand); animation: pulse 1s infinite; }
@keyframes pulse { 50% { opacity: .3; } }
.hp-cancel {
  margin: 0 14px 8px; border: 1px solid var(--line); background: #fff;
  border-radius: 8px; font-size: 12px; padding: 5px 12px; cursor: pointer; color: var(--muted);
}
.hp-cancel:hover { color: var(--red); border-color: var(--red); }

.panel-more {
  width: 100%; border: none; background: none; color: var(--muted);
  font-size: 12px; padding: 8px; cursor: pointer;
}
.panel-more:hover { color: var(--brand); }

.hp-hot { display: flex; gap: 6px; padding: 6px 14px 10px; flex-wrap: wrap; align-items: center; }
.ph-label { font-size: 11px; color: var(--muted); }
.hot-q {
  border: 1px solid var(--line); background: #fff; border-radius: 99px;
  padding: 5px 11px; font-size: 11.5px; cursor: pointer;
}
.hot-q:hover { border-color: var(--brand); color: var(--brand); }

.hp-input {
  border-top: 1px solid var(--line); padding: 10px;
  display: flex; gap: 8px; align-items: center; position: relative;
}
.hp-input input {
  flex: 1; border: 1px solid var(--line); border-radius: 10px;
  padding: 9px 11px; font-size: 13px; outline: none; background: #fafbfe;
}
.hp-input input:focus { border-color: var(--brand); }
.hp-input .send-btn {
  border: none; background: var(--grad); color: #fff; border-radius: 10px;
  padding: 9px 13px; font-size: 13px; font-weight: 800; cursor: pointer;
}
.hp-input .send-btn:disabled { opacity: .45; }

.suggest-list {
  position: absolute; bottom: 100%; left: 8px; right: 48px;
  background: #fff; border: 1px solid var(--line); border-radius: 12px;
  box-shadow: var(--shadow); overflow: hidden; z-index: 30;
}
.sg-item { display: flex; gap: 8px; padding: 9px 12px; cursor: pointer; font-size: 12.5px; align-items: center; }
.sg-item:hover { background: #f4f6fb; }
.sg-icon { font-size: 11px; color: var(--muted); min-width: 56px; flex: none; }

@media (max-width: 860px) {
  .home-panel { right: 12px; width: calc(100vw - 24px); bottom: 84px; }
  .fab { right: 14px; bottom: 14px; }
}
</style>
