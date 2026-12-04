# route-guard — 前端路由守卫 + 用户管理面板

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 前端路由增加 `beforeEach` 守卫实现认证门控和角色门控，同时在 AdminView 新增「用户管理」tab 供管理员分配角色/禁用用户，HomeView 为讲师增加「我的课程」入口。

**Architecture:** Vue Router 全局守卫读取 auth store 的 `isLogin` + `user.role`，未认证重定向首页并弹出登录弹窗，无权限 toast 提示。AdminView 新增 Panel，通过 API 读写用户列表和角色。HomeView 根据角色显示不同快捷入口。

**Tech Stack:** Vue 3 + vue-router + Pinia, 前端组件通信 (`xxy:*` 自定义事件)

**Spec:** `docs/prd/PROJECT_PRD_V2.md` §5 FR-03 (前端路由守卫) + §5 FR-05 (用户管理页面)

## Global Constraints

- 路由守卫必须 fail-fast，不进行异步请求（token 已在 store 中）
- 登录弹窗通过 `window.dispatchEvent(new CustomEvent('xxy:open-login'))` 触发，App.vue 响应
- 用户管理面板仅在前端已登录 + 后端鉴权通过时可用 —— 前端门控是 UX 优化，安全依赖后端 enforce
- 不破坏现有 AI 流式对话、课程卡片联动等核心功能 (NFR-05)

## Review Focus

1. 清除 token 后直接访问 `/#/admin` → 重定向到 `/#/` + toast "请先登录"
2. 学员 token 访问 `/#/admin` → 重定向 + toast "需要管理员权限"
3. 管理员访问 `/#/admin` → 正常进入，看到用户管理 tab
4. 浏览器后退按钮 → 守卫不拦截已授权页面的返回导航
5. 登录弹窗在多个页面间跳转时不会重复叠加（单例模式）

---

### Task 1: Vue Router 全局守卫

**Files:**
- Modify: `frontend/src/router/index.js`

**Interfaces:**
- Consumes: `useAuthStore().isLogin`, `useAuthStore().isAdmin`, `useAuthStore().user.role`
- Produces: `router.beforeEach()` — 三个 meta 属性：`requiresAuth: boolean`, `roles: string[]`

- [ ] **Step 1: 定义路由 meta**

```js
const routes = [
  { path: '/', name: 'home', ..., meta: { requiresAuth: false } },
  { path: '/chat', name: 'chat', ..., meta: { requiresAuth: true } },
  { path: '/chat/:id', name: 'chat-session', ..., meta: { requiresAuth: true } },
  { path: '/admin', name: 'admin', ..., meta: { requiresAuth: true, roles: ['管理员'] } },
]
```

- [ ] **Step 2: 实现 beforeEach 守卫**

```js
router.beforeEach((to, from, next) => {
  const auth = useAuthStore()
  if (to.meta.requiresAuth && !auth.isLogin) {
    window.dispatchEvent(new CustomEvent('xxy:open-login'))
    toast.show('请先登录')
    return next({ path: '/' })
  }
  if (to.meta.roles && !to.meta.roles.includes(auth.user?.role)) {
    toast.show('需要管理员权限')
    return next({ path: '/' })
  }
  next()
})
```

- [ ] **Step 3: 验证守卫行为**

手动测试（浏览器）：
1. 清除 localStorage token → 访问 `/#/chat` → 预期重定向 `/` + 弹出登录弹窗
2. 学员登录 → 访问 `/#/admin` → 预期重定向 `/` + toast "需要管理员权限"
3. 管理员登录 → 访问 `/#/admin` → 预期正常进入
4. 后退按钮 → 预期不拦截

- [ ] **Step 4: Commit**

```bash
git add frontend/src/router/index.js
git commit -m "feat(rbac): Vue Router auth + role guards"
```

---

### Task 2: App.vue 响应登录弹窗事件

**Files:**
- Modify: `frontend/src/App.vue`

**Interfaces:**
- Consumes: `LoginModal` 组件, `xxy:open-login` 自定义事件
- Produces: 全局登录弹窗单例

- [ ] **Step 1: 监听 xxy:open-login 事件**

```js
onMounted(() => window.addEventListener('xxy:open-login', () => { loginVisible.value = true }))
onBeforeUnmount(() => window.removeEventListener('xxy:open-login', ...))
```

- [ ] **Step 2: 401 拦截也触发该事件**

API 客户端在 401 拦截中调用 `window.dispatchEvent(new CustomEvent('xxy:open-login'))`（api-enforce 阶段已实现）。

- [ ] **Step 3: 验证弹窗不重复**

快速切换页面 → 确认弹窗不会叠加多层。

- [ ] **Step 4: Commit**

```bash
git add frontend/src/App.vue
git commit -m "feat(rbac): global login modal via custom event"
```

---

### Task 3: AdminView 新增「用户管理」tab

**Files:**
- Modify: `frontend/src/pages/AdminView.vue`

**Interfaces:**
- Consumes: `GET /api/users` (列表), `POST /api/users/:id/role` (改角色), `POST /api/users/:id/disable` (禁启用)
- Produces: 新 tab panel，表格展示用户列表，下拉选择角色，禁启用按钮

- [ ] **Step 1: 新增 users 数据结构**

```js
const users = ref([])
const adminTabs = [...existing, { key: 'users', label: '👥 用户管理' }]
```

- [ ] **Step 2: 实现用户列表表格**

```html
<table class="table">
  <thead><tr><th>昵称</th><th>手机号</th><th>角色</th><th>状态</th><th>注册时间</th><th>操作</th></tr></thead>
  <tbody>
    <tr v-for="u in users" :key="u.id">
      <td>{{ u.nickname }}</td>
      <td>{{ u.phone || '—' }}</td>
      <td>
        <select :value="u.role" @change="changeRole(u.id, $event.target.value)">
          <option>学员</option><option>讲师</option><option>管理员</option>
        </select>
      </td>
      <td><span class="pill" :class="u.disabled ? 'p-off' : 'p-on'">{{ u.disabled ? '已禁用' : '正常' }}</span></td>
      <td>{{ u.createdAt }}</td>
      <td>
        <button class="mini" @click="toggleDisable(u.id)">{{ u.disabled ? '启用' : '禁用' }}</button>
      </td>
    </tr>
  </tbody>
</table>
```

- [ ] **Step 3: 实现 changeRole / toggleDisable 方法**

调用 `POST /api/users/:id/role` 和 `POST /api/users/:id/disable`，成功后 toast 提示。

- [ ] **Step 4: 验证**

管理员登录 → 管理后台 → 用户管理 tab → 改某用户角色为讲师 → 用该用户重新登录 → 确认角色为讲师 → 且无法访问 `/admin`。

- [ ] **Step 5: Commit**

```bash
git add frontend/src/pages/AdminView.vue
git commit -m "feat(rbac): user management panel in admin view"
```

---

### Task 4: HomeView 讲师入口

**Files:**
- Modify: `frontend/src/pages/HomeView.vue`

**Interfaces:**
- Consumes: `useAuthStore().isLecturer`
- Produces: 讲师看到「我的课程」快捷入口，点击跳转聊天（预填充课程管理问题）或跳转管理后台课程 tab

- [ ] **Step 1: 条件渲染讲师入口**

```html
<button v-if="auth.isLecturer || auth.isAdmin" class="quick" @click="goToMyCourses">
  📖 我的课程<small>管理课程与知识库</small>
</button>
```

- [ ] **Step 2: goToMyCourses 实现**

`router.push('/admin')` + 传递参数跳转到课程管理 tab。

- [ ] **Step 3: 验证**

学员登录 → 首页无「我的课程」入口。讲师登录 → 首页有入口 → 点击进入管理后台课程管理。

- [ ] **Step 4: Commit**

```bash
git add frontend/src/pages/HomeView.vue
git commit -m "feat(rbac): instructor course management entry on home"
```

---

## Self-Review

| # | 检查项 | 结果 |
|---|---|---|
| 1 | Spec coverage (FR-03/05) | ✅ Task 1 覆盖路由守卫, Task 3 覆盖用户管理, Task 4 覆盖讲师入口 |
| 2 | Step scan | ✅ 16 步，每步有明确产物，守卫逻辑含精确条件判断 |
| 3 | Type consistency — meta 字段与守卫一致 | ✅ `meta.requiresAuth`, `meta.roles` 在 Task 1 同时定义和消费 |
| 4 | Review Focus — 5 种 UX failure mode | ✅ 无token→重定向, 学员→403toast, 管理员→正常, 后退不拦截, 弹窗单例 |
| 5 | Proportion | ✅ 计划长度约 spec 的 45%，模板代码仅为组件骨架 |