<script setup>
import { computed } from 'vue'
import { courses } from '@/data/mock'

const props = defineProps({
  id: { type: [Number, String], required: true },
  flag: { type: String, default: 'normal' } // normal / published / offline
})

const emit = defineEmits(['click'])

const c = computed(() => courses.find((x) => x.id === Number(props.id)))
const offline = computed(() => props.flag === 'offline')
const published = computed(() => props.flag === 'published')

const priceText = computed(() => (c.value ? (c.value.free ? '免费' : '¥' + c.value.price) : ''))
const ctaText = computed(() => {
  if (!c.value) return ''
  if (c.value.free) return '免费试学'
  if (offline.value) return '已下架'
  if (published.value) return '新上线 · 立即购买'
  return '立即购买'
})
</script>

<!-- 3.4 课程卡片（结构化推荐 + 购买引导），4.1 上下架状态实时联动 -->
<template>
  <div v-if="c" class="course-card" @click="emit('click', c.id)">
    <div class="cc-img" :style="{ background: c.gradient }"><span>{{ c.emoji }}</span></div>
    <div class="cc-body">
      <div class="cc-title">
        {{ c.title }}
        <em v-if="published" class="new-badge">新</em>
        <em v-if="offline" class="off-badge">已下架</em>
      </div>
      <div class="cc-meta">{{ c.category }} · {{ c.level }} · {{ c.lessons }} 课时</div>
      <div class="cc-foot">
        <span class="c-price" :class="{ free: c.free }">{{ priceText }}</span>
        <span class="cc-cta">{{ ctaText }}</span>
      </div>
    </div>
  </div>
</template>

<style scoped>
.course-card {
  display: flex; gap: 12px; margin: 10px 0;
  border: 1px solid var(--line); border-radius: 12px; padding: 12px;
  cursor: pointer; transition: .15s; background: #fafbfe;
}
.course-card:hover { border-color: var(--brand); transform: translateY(-1px); }
.cc-img { width: 58px; height: 58px; border-radius: 10px; display: grid; place-items: center; font-size: 26px; flex: none; }
.cc-title { font-weight: 800; font-size: 13.5px; line-height: 1.4; }
.new-badge { font-size: 10px; font-style: normal; color: #fff; background: #ff5958; border-radius: 99px; padding: 1px 6px; margin-left: 6px; vertical-align: 1px; font-weight: 800; }
.off-badge { font-size: 10px; font-style: normal; color: #fff; background: #555; border-radius: 99px; padding: 1px 6px; margin-left: 6px; font-weight: 700; }
.cc-meta { font-size: 11.5px; color: var(--muted); margin: 4px 0 8px; }
.cc-foot { display: flex; align-items: center; justify-content: space-between; }
.c-price { font-weight: 800; color: var(--ink); font-size: 15px; }
.c-price.free { color: var(--green); }
.cc-cta { font-size: 12px; font-weight: 700; color: #fff; background: var(--grad); padding: 4px 12px; border-radius: 99px; }
</style>
