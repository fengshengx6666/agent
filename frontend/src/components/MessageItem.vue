<script setup>
import { computed } from 'vue'
import { markdownToHtml } from '@/utils/markdown'
import { useChatStore } from '@/store/chat'
import CourseCard from './CourseCard.vue'

const chat = useChatStore()

const props = defineProps({
  msg: { type: Object, required: true },
  sessionId: { type: String, required: true },
  compact: { type: Boolean, default: false }
})

const emit = defineEmits(['copy', 'regen', 'feedback', 'share', 'course-click'])

/**
 * 把一条消息内容切成 [markdown 片段, 课程卡片, ...] 序列：
 * `::course:1::` 占位符 → <CourseCard>，其余 Markdown 富文本渲染（3.4）
 */
const parts = computed(() => {
  const raw = String(props.msg.content || '')
  const segs = raw.split(/::course:(\d+)::/g)
  const out = []
  for (let i = 0; i < segs.length; i++) {
    if (i % 2 === 0) {
      const text = segs[i]
      if (text.trim()) out.push({ type: 'md', html: markdownToHtml(text).html })
    } else {
      out.push({ type: 'course', id: Number(segs[i]) })
    }
  }
  return out
})

/* 4.1 卡片状态：读取管理后台设置的课程上下架 flag */
function flagOf(courseId) {
  return chat.courseFlags[courseId] || 'normal'
}

const showOps = computed(() => props.msg.role === 'assistant' && !props.msg.streaming)
const fbOn = computed(() => (props.msg.feedback === 'up' ? 'up' : props.msg.feedback === 'down' ? 'down' : ''))
</script>

<template>
  <div class="msg" :class="msg.role">
    <div class="msg-avatar" :class="{ 'ai-avatar': msg.role === 'assistant' }">
      {{ msg.role === 'user' ? '我' : 'AI' }}
    </div>
    <div class="msg-bubble">
      <div class="msg-text md" :class="{ compact }">
        <template v-for="(p, i) in parts" :key="i">
          <!-- eslint-disable-next-line vue/no-v-html -->
          <template v-if="p.type === 'md'"><div v-html="p.html"></div></template>
          <CourseCard
            v-else
            :id="p.id"
            :flag="flagOf(p.id)"
            @click="(cid) => emit('course-click', cid)"
          />
        </template>
        <span v-if="msg.streaming" class="stream-caret"></span>
      </div>

      <!-- 3.5 AI 回复操作 -->
      <div v-if="showOps" class="msg-ops">
        <button class="op" @click="emit('copy', msg)">📋 复制</button>
        <button class="op" @click="emit('regen', msg)">↻ 重新生成</button>
        <button class="op" :class="{ on: fbOn === 'up' }" @click="emit('feedback', msg, 'up')">👍 有用</button>
        <button class="op" :class="{ on: fbOn === 'down' }" @click="emit('feedback', msg, 'down')">👎 没帮助</button>
        <button class="op" @click="emit('share', msg)">🔗 分享</button>
      </div>
    </div>
    <div class="msg-time">{{ msg.time || '' }}</div>
  </div>
</template>

<style scoped>
.msg { display: flex; gap: 10px; margin-bottom: 18px; }
.msg.user { flex-direction: row-reverse; }
.msg-avatar {
  width: 34px; height: 34px; border-radius: 50%; flex: none;
  display: grid; place-items: center; font-size: 12px; font-weight: 800;
  background: var(--grad); color: #fff;
}
.msg.user .msg-avatar { background: #1f2430; }
.msg-bubble {
  max-width: 68%; border-radius: 14px; padding: 12px 14px;
  background: #f4f6fb; font-size: 14px; line-height: 1.65;
}
.msg.ai .msg-bubble, .msg.assistant .msg-bubble { background: #fff; border: 1px solid var(--line); }
.msg-time { font-size: 10px; color: var(--muted); margin-top: 4px; width: 34px; text-align: center; flex: none; }
.msg.user .msg-time { text-align: center; }
.compact { font-size: 13px; }

.msg-ops { display: flex; gap: 6px; margin-top: 10px; flex-wrap: wrap; }
.op {
  border: 1px solid var(--line); background: #fff; border-radius: 8px;
  font-size: 11.5px; padding: 4px 9px; cursor: pointer; color: var(--muted); transition: .15s;
}
.op:hover { color: var(--ink); border-color: var(--brand); }
.op.on { color: var(--brand); border-color: var(--brand); background: #eef2ff; }
</style>
