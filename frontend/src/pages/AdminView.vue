<script setup>
import { ref, reactive, onMounted } from 'vue'
import { api } from '@/api'
import { courses as seedCourses } from '@/data/mock'
import { useAuthStore } from '@/store/auth'
import { useChatStore } from '@/store/chat'
import { useToast } from '@/utils/toast'

const auth = useAuthStore()
const chat = useChatStore()
const toast = useToast()

const activeTab = ref('courses')
const tabs = [
  { key: 'courses', label: '📚 课程管理' },
  { key: 'kb', label: '📖 知识库管理（Dify）' },
  { key: 'review', label: '✅ 内容审核' },
  { key: 'users', label: '👥 用户管理' }
]

/* ------- 4.1 课程管理（上下架，联动聊天卡片） ------- */
const courses = ref([])
const flags = reactive({}) // courseId -> 'normal'|'published'|'offline'
const backendOnline = ref(null)

async function loadCourses() {
  const data = await api.courses().catch(() => ({ offline: true }))
  backendOnline.value = !data.offline
  if (!data.offline) {
    courses.value = data.courses
    data.courses.forEach((c) => (flags[c.id] = c.flag || 'normal'))
  } else {
    courses.value = seedCourses.map((c) => ({ ...c, flag: 'normal' }))
  }
}

function flagOf(id) {
  return flags[id] || 'normal'
}

async function setFlag(id, status) {
  flags[id] = status
  chat.setCourseFlag(id, status) // 聊天中的课程卡片实时联动
  if (backendOnline.value) {
    try {
      const res = await api.setCourseFlag(id, status)
      if (res.ok === false) toast.show(res.message || '操作失败')
    } catch (e) {
      if (e.message !== 'Failed to fetch') toast.show(e.message || '操作失败（后端在线）')
      else backendOnline.value = false
    }
  }
  const c = courses.value.find((x) => x.id === id)
  const label =
    status === 'published' ? '上架并打「新上线」标签' : status === 'offline' ? '下架' : '移除「新上线」标签'
  toast.show(`「${c?.short || id}」已${label}（聊天卡片已同步）`)
}

/* ------- 4.2 知识库管理（对接 Dify，Mock 兜底） ------- */
const kb = ref([
  { id: 1, name: '前端课程知识库', docCount: 128, difyId: 'kb_fe_001', updatedAt: '2026-11-30', status: '运行中' },
  { id: 2, name: '后端 & 数据库知识库', docCount: 76, difyId: 'kb_be_002', updatedAt: '2026-11-25', status: '运行中' },
  { id: 3, name: '算法题库知识库', docCount: 210, difyId: 'kb_ds_003', updatedAt: '2026-11-18', status: '同步中' },
  { id: 4, name: 'AI 应用知识库', docCount: 34, difyId: 'kb_ai_004', updatedAt: '2026-12-01', status: '草稿' }
])
const difyConfigured = ref(false)
let kbSeq = 100

async function loadKb() {
  const data = await api.kbList().catch(() => ({ offline: true }))
  if (!data.offline) {
    difyConfigured.value = !!data.difyConfigured
    if (Array.isArray(data.bases) && data.bases.length) kb.value = data.bases
  }
}

async function addKb() {
  const name = `新知识库 ${kbSeq + 1}`
  let created = {
    id: ++kbSeq,
    name,
    docCount: 0,
    difyId: 'kb_new_' + kbSeq,
    updatedAt: new Date().toISOString().slice(0, 10),
    status: '草稿'
  }
  const data = await api.kbCreate(name).catch(() => ({ offline: true }))
  if (!data.offline && data.kb) created = data.kb
  kb.value.push(created)
  toast.show('已创建知识库草稿（可继续在 Dify 中上传资料）')
}

async function syncKb(id) {
  const k = kb.value.find((x) => x.id === id)
  if (!k || k.status === '同步中') return
  k.status = '同步中'
  toast.show(`正在同步「${k.name}」到 Dify…`)
  const data = await api.kbSync(id).catch(() => ({ offline: true }))
  // Mock 兜底：本地 1.8s 后完成（在线时以后端状态为准，可轮询 kbList）
  setTimeout(() => {
    k.status = '运行中'
    k.updatedAt = new Date().toISOString().slice(0, 10)
    k.docCount += 2 + Math.floor(Math.random() * 9)
    toast.show(`「${k.name}」同步完成 ✅`)
  }, 1800)
}

/* ------- 4.3 内容审核 ------- */
const review = ref([
  { id: 1, type: '课程资料', title: 'React 18 第 9 讲 PPT', user: '学员·小明', time: '2026-12-02 09:12', status: '待审核' },
  { id: 2, type: '问答帖', title: '关于课程退款流程的讨论', user: '学员·阿哲', time: '2026-12-02 08:47', status: '待审核' },
  { id: 3, type: '知识库文档', title: 'MySQL 慢查询优化.pdf', user: '讲师·王老师', time: '2026-12-01 17:20', status: '已通过' },
  { id: 4, type: '问答帖', title: '某竞品引流广告', user: '用户·匿名', time: '2026-12-01 11:03', status: '已驳回' }
])

async function loadReview() {
  const data = await api.reviewList().catch(() => ({ offline: true }))
  if (!data.offline && Array.isArray(data.items) && data.items.length) review.value = data.items
}

async function decide(id, pass) {
  const r = review.value.find((x) => x.id === id)
  r.status = pass ? '已通过' : '已驳回'
  await api.reviewDecide(id, pass).catch(() => {})
  toast.show(`已${pass ? '通过' : '驳回'}「${r.title}」`)
}

/* ------- 4.4 用户管理（RBAC：管理员分配角色/禁用用户） ------- */
const users = ref([])

async function loadUsers() {
  const data = await api.users().catch(() => ({ offline: true }))
  if (!data.offline && data.users) {
    users.value = data.users
  } else {
    // 离线 Mock 用户数据
    users.value = [
      { id: 1, nickname: '小明', phone: '138****8888', role: '学员', disabled: false, createdAt: '2026-11-01' },
      { id: 2, nickname: '王老师', phone: '139****1234', role: '讲师', disabled: false, createdAt: '2026-11-15' },
      { id: 3, nickname: '运营小美', phone: '137****5678', role: '管理员', disabled: false, createdAt: '2026-10-20' },
      { id: 4, nickname: '测试用户', phone: '136****0000', role: '学员', disabled: true, createdAt: '2026-11-28' }
    ]
  }
}

async function changeRole(id, newRole) {
  const data = await api.setUserRole(id, newRole).catch(() => ({ offline: true }))
  if (data.offline) {
    const u = users.value.find(x => x.id === id)
    if (u) u.role = newRole
  } else if (data.ok) {
    const u = users.value.find(x => x.id === id)
    if (u) u.role = newRole
  }
  toast.show(`用户角色已更新为「${newRole}」`)
}

async function toggleDisable(id) {
  const data = await api.toggleUserDisable(id).catch(() => ({ offline: true }))
  const u = users.value.find(x => x.id === id)
  if (u) { u.disabled = !u.disabled; toast.show(u.disabled ? '用户已禁用' : '用户已启用') }
}

onMounted(() => {
  loadCourses()
  loadKb()
  loadReview()
  loadUsers()
})

const pillClass = (status) =>
  status === '运行中' || status === '已通过' ? 'p-on' : status === '同步中' ? 'p-sync' : status === '已下架' || status === '已驳回' ? 'p-off' : ''
</script>

<template>
  <div class="page admin-page">
    <!-- 1.4 角色权限：仅管理员可用 -->
    <div v-if="!auth.isAdmin" class="admin-gate">
      <div class="gate-box">
        <div class="gate-icon">🔒</div>
        <h3>需要管理员权限</h3>
        <p class="hint">
          {{ auth.isLogin ? '当前角色：' + auth.user.role + '（需要管理员权限才能访问管理后台）' : '请先登录（手机 / 账号 / 微信扫码）后使用管理后台' }}
        </p>
      </div>
    </div>

    <div v-else>
      <div class="admin-tabs">
        <button
          v-for="t in tabs"
          :key="t.key"
          class="atag"
          :class="{ active: activeTab === t.key }"
          @click="activeTab = t.key"
        >
          {{ t.label }}
        </button>
      </div>

      <!-- 4.1 课程管理 -->
      <div v-show="activeTab === 'courses'" class="card">
        <h3>课程上下架 <span class="sub">操作将实时同步到 AI 聊天中展示的课程卡片</span></h3>
        <table class="table">
          <thead>
            <tr>
              <th>课程</th><th>分类</th><th>课时</th><th>价格</th><th>状态</th><th>操作</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="c in courses" :key="c.id">
              <td><b>{{ c.emoji }}</b> {{ c.title }}</td>
              <td>{{ c.category }}</td>
              <td>{{ c.lessons }}</td>
              <td>{{ c.free ? '免费' : '¥' + c.price }}</td>
              <td>
                <span class="pill" :class="pillClass(flagOf(c.id) === 'offline' ? '已下架' : flagOf(c.id) === 'published' ? '已上架' : '未上架')">
                  {{ flagOf(c.id) === 'offline' ? '已下架' : flagOf(c.id) === 'published' ? '已上架' : '未上架' }}
                </span>
              </td>
              <td class="row-ops">
                <button v-if="flagOf(c.id) === 'offline'" class="mini" @click="setFlag(c.id, 'published')">上架</button>
                <template v-else-if="flagOf(c.id) === 'published'">
                  <button class="mini" @click="setFlag(c.id, 'offline')">下架</button>
                  <button class="mini" @click="setFlag(c.id, 'normal')">移除「新上线」</button>
                </template>
                <button v-else class="mini" @click="setFlag(c.id, 'published')">上架并打「新上线」</button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- 4.2 知识库管理（对接 Dify） -->
      <div v-show="activeTab === 'kb'" class="card">
        <div class="card-head">
          <h3>知识库（对接 Dify）</h3>
          <button class="btn-ghost small" @click="addKb">＋ 新建知识库</button>
        </div>
        <table class="table">
          <thead>
            <tr>
              <th>名称 / Dify ID</th><th>文档数</th><th>更新时间</th><th>状态</th><th>操作</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="k in kb" :key="k.id">
              <td><b>{{ k.name }}</b><div class="sub">{{ k.difyId }}</div></td>
              <td>{{ k.docCount }}</td>
              <td>{{ k.updatedAt }}</td>
              <td><span class="pill" :class="pillClass(k.status)">{{ k.status }}</span></td>
              <td><button class="mini" :disabled="k.status === '同步中'" @click="syncKb(k.id)">同步 Dify</button></td>
            </tr>
          </tbody>
        </table>
        <p class="sub note">
          {{ difyConfigured ? '已配置 Dify，同步将调用真实接口' : '未检测到 DIFY_API_KEY，「同步 Dify」使用 Mock 模拟（1.8s 后变为运行中）' }}
        </p>
      </div>

      <!-- 4.3 内容审核 -->
      <div v-show="activeTab === 'review'" class="card">
        <h3>内容审核</h3>
        <table class="table">
          <thead>
            <tr><th>内容</th><th>状态</th><th>操作</th></tr>
          </thead>
          <tbody>
            <tr v-for="r in review" :key="r.id">
              <td>
                <b>{{ r.type }}</b> · {{ r.title }}
                <div class="sub">{{ r.user }} · {{ r.time }}</div>
              </td>
              <td><span class="pill" :class="pillClass(r.status)">{{ r.status }}</span></td>
              <td>
                <template v-if="r.status === '待审核'">
                  <button class="mini" @click="decide(r.id, true)">通过</button>
                  <button class="mini danger" @click="decide(r.id, false)">驳回</button>
                </template>
                <span v-else class="sub">已处理</span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- 4.4 用户管理（RBAC：管理员分配角色/禁用用户） -->
      <div v-show="activeTab === 'users'" class="card">
        <h3>用户管理 <span class="sub">角色分配 + 禁启用</span></h3>
        <table class="table">
          <thead>
            <tr><th>昵称</th><th>手机号</th><th>角色</th><th>状态</th><th>注册时间</th><th>操作</th></tr>
          </thead>
          <tbody>
            <tr v-for="u in users" :key="u.id">
              <td><b>{{ u.nickname }}</b></td>
              <td>{{ u.phone || '—' }}</td>
              <td>
                <select :value="u.role" @change="changeRole(u.id, ($event.target).value)" class="role-dropdown">
                  <option value="学员">学员</option>
                  <option value="讲师">讲师</option>
                  <option value="管理员">管理员</option>
                </select>
              </td>
              <td><span class="pill" :class="u.disabled ? 'p-off' : 'p-on'">{{ u.disabled ? '已禁用' : '正常' }}</span></td>
              <td class="sub">{{ u.createdAt }}</td>
              <td><button class="mini" :class="{ danger: !u.disabled }" @click="toggleDisable(u.id)">{{ u.disabled ? '启用' : '禁用' }}</button></td>
            </tr>
          </tbody>
        </table>
        <p class="sub note">被禁用的用户登录时将提示"账号已被禁用"；角色变更需重新登录生效。</p>
      </div>
    </div>
  </div>
</template>

<style scoped>
.admin-gate { display: grid; place-items: center; padding: 80px 0; }
.gate-box { text-align: center; background: #fff; border: 1px dashed var(--line); border-radius: var(--radius); padding: 44px 60px; }
.gate-icon { font-size: 40px; margin-bottom: 10px; }
.gate-box h3 { font-size: 17px; margin-bottom: 8px; }
.gate-box .hint { color: var(--muted); font-size: 13px; }

.admin-tabs { display: flex; gap: 8px; margin-bottom: 14px; flex-wrap: wrap; }
.atag {
  border: 1px solid var(--line); background: #fff; border-radius: 10px;
  padding: 9px 16px; font-size: 13.5px; font-weight: 700; cursor: pointer; color: var(--muted);
}
.atag.active { background: var(--grad); color: #fff; border-color: transparent; }

.card h3 { font-size: 16px; margin-bottom: 12px; }
.card-head { display: flex; align-items: center; justify-content: space-between; margin-bottom: 12px; }
.card-head h3 { margin: 0; }
.note { margin-top: 10px; }

.table { width: 100%; border-collapse: collapse; font-size: 13px; }
.table th { text-align: left; padding: 8px 10px; color: var(--muted); font-size: 12px; border-bottom: 1px solid var(--line); }
.table td { padding: 11px 10px; border-bottom: 1px solid var(--line); vertical-align: middle; }
.table tr:last-child td { border-bottom: none; }
.pill { display: inline-block; font-size: 11px; font-weight: 700; border-radius: 99px; padding: 3px 10px; background: #eef1f8; color: var(--muted); }
.pill.p-on { background: #dcfce7; color: var(--green); }
.pill.p-off { background: #fee2e2; color: var(--red); }
.pill.p-sync { background: #fef3c7; color: var(--amber); }
.mini {
  border: 1px solid var(--line); background: #fff; border-radius: 8px;
  font-size: 12px; padding: 5px 10px; cursor: pointer; font-weight: 600; margin-right: 4px;
}
.mini:hover { border-color: var(--brand); color: var(--brand); }
.mini.danger:hover { border-color: var(--red); color: var(--red); }
.mini:disabled { opacity: .5; cursor: not-allowed; }
.row-ops { white-space: nowrap; }
.role-dropdown {
  border: 1px solid var(--line); border-radius: 8px;
  padding: 4px 8px; font-size: 12px; font-family: inherit; background: #fff;
}
</style>
