<script setup>
import { ref, computed, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useChatStore } from '@/store/chat'
import { useAi } from '@/composables/useAi'
import { useToast } from '@/utils/toast'
import { hotQuestions, suggestPool, courses } from '@/data/mock'
import MessageItem from '../components/MessageItem.vue'

const router = useRouter()
const route = useRoute()
const chat = useChatStore()
const { send, regen, cancel, loadOld } = useAi()
const toast = useToast()

const input = ref('')
const suggestShow = ref(false)
const showOld = computed(() => !chat.loadedOld)

const session = computed(() => {
  const id = route.params.id || chat.activeId
  return chat.sessions.find((s) => s.id === id) || chat.active
})

watch(
  () => route.params.id,
  (id) => {
    if (id) chat.activeId = id
  },
  { immediate: true }
)

/* 首页课程卡片点击 → 预填充问题（store.prefill） */
watch(
  () => chat.prefill,
  (v) => {
    if (v) {
      input.value = v
      chat.prefill = ''
    }
  },
  { immediate: true }
)

/* 3.2 热门问题点击快捷填充 */
function fill(q) {
  input.value = q
  submit()
}

/* 3.3 输入联想搜索 */
function onInput() {
  const kw = input.value.trim().toLowerCase()
  suggestShow.value = !!kw
}
const suggestions = computed(() => {
  const kw = input.value.trim().toLowerCase()
  if (!kw) return []
  return suggestPool.filter((s) => s.toLowerCase().includes(kw)).slice(0, 6)
})
function pickSuggestion(v) {
  input.value = v
  suggestShow.value = false
}

async function submit() {
  const text = input.value.trim()
  if (!text || chat.streaming) return
  input.value = ''
  suggestShow.value = false
  await send({ sessionId: session.value?.id, question: text })
}

function onKeydown(e) {
  if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
    e.preventDefault()
    submit()
  }
}

async function onCopy(m) {
  const plain = String(m.content || '').replace(/::course:\d+::/g, '')
  try {
    await navigator.clipboard.writeText(plain)
    toast.show('回答已复制到剪贴板')
  } catch {
    toast.show('复制失败，请手动选择文本')
  }
}

function onRegen() {
  regen()
}

function onFeedback(m, val) {
  if (!session.value) return
  const v = m.feedback === val ? null : val
  m.feedback = v
  chat.updateFeedback(session.value.id, m.mid, v)
  if (v === 'up') toast.show('感谢反馈，我们会持续改进！')
  else if (v === 'down') toast.show('已收到你的反馈，将优化回答质量')
}

function onShare(m) {
  const url = location.href
  const snippet = String(m.content || '').replace(/::course:\d+::/g, '').slice(0, 40)
  navigator.clipboard
    .writeText(url + ' —「' + snippet + '」')
    .then(() => toast.show('分享链接已复制'))
    .catch(() => toast.show('链接：' + url))
}

function onCourseClick(cid) {
  const c = courses.find((x) => x.id === Number(cid))
  input.value = `怎么学「${c ? c.short : '课程 ' + cid}」比较好？`
}

/* 3.7 会话侧栏：切换 / 删除 / 下拉加载更多 */
function switchTo(id) {
  chat.activeId = id
  if (route.params.id !== id) router.push('/chat/' + id)
}
function remove(id) {
  chat.removeSession(id)
  toast.show('会话已删除')
}

const hintVisible = computed(() => !!hint.value)
const hintText = computed(() => (hint.value === 'prepare' ? 'AI 正在准备回复…' : 'AI 正在回复…'))
</script>

<template>
  <div class="page chat-page">
    <!-- 3.7 会话列表（侧栏） -->
    <aside class="chat-side">
      <div class="side-head">
        <h3>历史会话</h3>
        <span class="sub">侧栏 · 下拉加载更多</span>
      </div>
      <div class="session-list">
        <div
          v-for="s in chat.reversed"
          :key="s.id"
          class="sess"
          :class="{ active: s.id === session?.id }"
          @click="switchTo(s.id)"
        >
          <div>
            <div class="sess-title">{{ s.title }}</div>
            <div class="sess-meta">{{ s.messages.length }} 条 · {{ s.createdAt }}</div>
          </div>
          <button class="sess-del" title="删除会话" @click.stop="remove(s.id)">✕</button>
        </div>
        <button v-if="showOld" class="sess-empty" @click="loadOld()">⌄ 加载更多历史会话</button>
        <div v-else class="sess-empty static">已全部加载</div>
      </div>
    </aside>

    <div class="chat-main">
      <div class="chat-top">
        <span>🤖 AI 学习助理</span>
        <span class="chat-status" :class="{ busy: chat.streaming }">
          {{ chat.streaming ? '回复中…' : '随时提问' }}
        </span>
      </div>

      <!-- 消息流 -->
      <div class="msg-host">
        <template v-if="session">
          <MessageItem
            v-for="m in session.messages"
            :key="m.mid"
            :msg="m"
            :session-id="session.id"
            course-flag="normal"
            @copy="onCopy"
            @regen="onRegen"
            @feedback="onFeedback"
            @share="onShare"
            @course-click="onCourseClick"
          />
          <div v-if="!session.messages.length" class="empty-tip">
            开始提问吧，AI 会结合课程知识库回答 👇
          </div>
        </template>
      </div>

      <!-- 3.8 状态提示 -->
      <div v-if="hintVisible" class="typing-hint">{{ hintText }}</div>
      <button v-if="chat.streaming" class="cancel-gen" @click="cancel()">⏹ 停止生成</button>

      <!-- 3.2 热门问题推荐 -->
      <div class="hot-row">
        <span class="hot-label">🔥 热门问题</span>
        <button v-for="q in hotQuestions" :key="q" class="hot-q" @click="fill(q)">{{ q }}</button>
      </div>

      <!-- 3.3 输入联想搜索 -->
      <div class="input-box">
        <div v-if="suggestShow && suggestions.length" class="suggest-list">
          <div v-for="s in suggestions" :key="s" class="sg-item" @mousedown.prevent="pickSuggestion(s)">
            <span class="sg-icon">{{ /？$/.test(s) ? '💬 问题' : '📦 课程' }}</span>
            <span>{{ s }}</span>
          </div>
        </div>
        <textarea
          v-model="input"
          rows="1"
          placeholder="输入问题，AI 将结合课程知识库回答（输入时可见联想搜索）"
          @keydown="onKeydown"
          @input="onInput"
          @blur="suggestShow = false"
        ></textarea>
        <button class="send-btn" :disabled="chat.streaming || !input.trim()" @click="submit">发送</button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.chat-page {
  display: grid;
  grid-template-columns: 240px 1fr;
  gap: 16px;
  height: calc(100vh - 58px - 40px);
  min-height: 520px;
}
.chat-side {
  background: var(--card); border: 1px solid var(--line); border-radius: var(--radius);
  box-shadow: var(--shadow); display: flex; flex-direction: column; overflow: hidden;
}
.side-head { padding: 14px; border-bottom: 1px solid var(--line); display: flex; flex-direction: column; gap: 2px; }
.side-head h3 { font-size: 14px; }
.session-list { flex: 1; overflow-y: auto; padding: 8px; }
.sess {
  display: flex; align-items: center; gap: 8px;
  padding: 10px; border-radius: 10px; cursor: pointer;
}
.sess:hover { background: #f4f6fb; }
.sess.active { background: #eef2ff; }
.sess > div:first-child { flex: 1; min-width: 0; }
.sess-title { font-size: 13px; font-weight: 700; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.sess-meta { font-size: 11px; color: var(--muted); }
.sess-del { border: none; background: none; color: var(--muted); cursor: pointer; font-size: 11px; }
.sess-del:hover { color: var(--red); }
.sess-empty {
  width: 100%; border: none; background: none; text-align: center;
  color: var(--muted); font-size: 12px; padding: 14px; cursor: pointer;
}
.sess-empty.static { cursor: default; }
.sess-empty:not(.static):hover { color: var(--brand); }

.chat-main {
  background: var(--card); border: 1px solid var(--line); border-radius: var(--radius);
  box-shadow: var(--shadow); display: flex; flex-direction: column; overflow: hidden;
}
.chat-top {
  display: flex; justify-content: space-between; align-items: center;
  padding: 14px 18px; border-bottom: 1px solid var(--line); font-weight: 800; font-size: 14px;
}
.chat-status { font-size: 12px; font-weight: 500; color: var(--green); }
.chat-status.busy { color: var(--amber); }
.msg-host { flex: 1; overflow-y: auto; padding: 18px; }
.empty-tip { text-align: center; color: var(--muted); padding: 40px 0; font-size: 13px; }

.typing-hint {
  font-size: 12px; color: var(--muted); padding: 0 18px 8px;
  display: flex; align-items: center; gap: 6px;
}
.typing-hint::before {
  content: ''; width: 8px; height: 8px; border-radius: 50%;
  background: var(--brand); animation: pulse 1s infinite;
}
@keyframes pulse { 50% { opacity: .3; } }
.cancel-gen {
  margin: 0 18px 8px; border: 1px solid var(--line); background: #fff;
  border-radius: 8px; font-size: 12px; padding: 5px 12px; cursor: pointer; color: var(--muted);
}
.cancel-gen:hover { color: var(--red); border-color: var(--red); }

.hot-row {
  padding: 0 18px 10px; display: flex; flex-wrap: wrap; gap: 6px; align-items: center;
}
.hot-label { font-size: 12px; color: var(--muted); margin-right: 4px; }
.hot-q {
  border: 1px solid var(--line); background: #fff; border-radius: 99px;
  padding: 7px 14px; font-size: 12.5px; cursor: pointer; transition: .15s;
}
.hot-q:hover { border-color: var(--brand); color: var(--brand); }

.input-box {
  border-top: 1px solid var(--line); padding: 12px 14px;
  display: flex; gap: 8px; align-items: flex-end; position: relative;
}
.input-box textarea {
  flex: 1; border: 1px solid var(--line); border-radius: 12px;
  padding: 10px 12px; font-size: 14px; font-family: inherit; resize: none;
  max-height: 110px; outline: none; line-height: 1.5; background: #fafbfe;
}
.input-box textarea:focus { border-color: var(--brand); background: #fff; }
.send-btn {
  border: none; background: var(--grad); color: #fff; border-radius: 12px;
  padding: 10px 18px; font-size: 14px; font-weight: 800; cursor: pointer; flex: none;
}
.send-btn:disabled { opacity: .45; cursor: not-allowed; }

.suggest-list {
  position: absolute; bottom: 100%; left: 14px; right: 78px;
  background: #fff; border: 1px solid var(--line); border-radius: 12px;
  box-shadow: var(--shadow); overflow: hidden; z-index: 30;
}
.sg-item { display: flex; gap: 8px; padding: 10px 12px; cursor: pointer; font-size: 13px; align-items: center; }
.sg-item:hover { background: #f4f6fb; }
.sg-icon { font-size: 11px; color: var(--muted); min-width: 56px; flex: none; }

@media (max-width: 860px) {
  .chat-page { grid-template-columns: 1fr; height: auto; }
  .chat-side { display: none; }
}
</style>
