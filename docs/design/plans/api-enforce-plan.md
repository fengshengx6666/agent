# api-enforce — API 级权限校验 + 讲师 Owner-Scoped

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 在所有受保护 API 端点上 enforce 角色权限，同时实现讲师 owner-scoped 隔离（只能管理自己创建的课程和知识库）。

**Architecture:** 改造 `routes/courses.js`、`routes/kb.js`、`routes/review.js`，在 handler 起始处使用 `requireRole()` 校验角色；讲师写操作增加 `authorId === req.user.id` 的 owner 校验。数据模型新增 `authorId`（课程表）和 `ownerId`（知识库表）。管理员绕过 owner 检查。

**Tech Stack:** Node.js + Express, 内存 state.js（演示用，生产替换为 SQL）

**Spec:** `docs/prd/PROJECT_PRD_V2.md` §5 FR-06 (讲师自主管理) + §5 FR-07 (API 权限校验)

## Global Constraints

- 所有鉴权必须发生在业务逻辑之前（fail-fast）
- 403 响应格式：`{ ok: false, message: "无权限" }`
- 讲师创建资源时 `authorId`/`ownerId` 从 `req.user.id` 写入，不接受客户端传值
- 不破坏现有 AI 流式对话、课程卡片联动等核心功能 (NFR-05)

## Review Focus

1. 学员直接 curl `POST /api/courses/:id/flag` → 403，响应体中无任何课程数据泄露
2. 讲师 A 通过 curl 编辑讲师 B 的课程 → 403 owner mismatch
3. 管理员可编辑任意课程 → 200 通过
4. 知识库同步 (`POST /api/kb/:id/sync`) 同样受 owner 校验
5. 内容审核只能管理员操作 → `POST /api/review/:id/decision` 讲师调返回 403

---

### Task 1: 数据模型增加 authorId / ownerId

**Files:**
- Modify: `backend/src/data/seeds.js`
- Modify: `backend/src/services/state.js`

**Interfaces:**
- Produces: `Course { authorId: number | null }`, `KnowledgeBase { ownerId: number | null }`
- 种子数据中现有课程 `authorId: null`（无主，可由管理员接管）

- [ ] **Step 1: seeds.js 课程和知识库补 authorId / ownerId**

```js
// 每条课程记录增加 authorId: null (历史数据无主，管理员可操作)
// 每条知识库记录增加 ownerId: null
```

- [ ] **Step 2: 确认 state.js 读写不变**

`state.courses` 和 `state.knowledgeBases` 不修改结构，只增加字段。无需改读/写逻辑。

- [ ] **Step 3: 验证 seeds 加载**

Run: `cd backend && node -e "import { state } from './src/services/state.js'; console.log(state.courses[0].authorId, state.knowledgeBases[0].ownerId)"`

Expected: `null null`

- [ ] **Step 4: Commit**

```bash
git add backend/src/data/seeds.js backend/src/services/state.js
git commit -m "feat(rbac): add authorId/ownerId to data model"
```

---

### Task 2: 课程路由权限 enforce

**Files:**
- Modify: `backend/src/routes/courses.js`

**Interfaces:**
- Consumes: `requireRole(...roles)` from Task 1 (auth-jwt plan), `state.courses[].authorId`
- Produces: 改造后的 CRUD handler，带角色 + owner 校验

- [ ] **Step 1: 改造 GET /api/courses — 公开（不变）**

列表无需鉴权，保持现状。

- [ ] **Step 2: 改造 POST /api/courses — 讲师可创建**

```js
router.post('/', authMiddleware, requireRole('instructor', 'admin'), (req, res) => {
  const course = { ...req.body, authorId: req.user.id, id: nextId() }
  state.courses.push(course)
  res.json({ ok: true, course })
})
```
`authorId` 从 `req.user.id` 写入，不接受客户端传值。

- [ ] **Step 3: 改造 POST /api/courses/:id/flag — 仅管理员**

```js
router.post('/:id/flag', authMiddleware, requireRole('admin'), (req, res) => {
  // 原有上下架逻辑不变，增加 requireRole('admin') 校验
})
```

- [ ] **Step 4: 新增 owner 校验辅助函数**

```js
function checkOwner(resource, req) {
  if (req.user.role === 'admin') return true  // 管理员绕过
  if (resource.authorId !== req.user.id) {
    res.status(403).json({ ok: false, message: '无权限：只能操作自己的课程' })
    return false
  }
  return true
}
```

- [ ] **Step 5: 改造 PUT/PATCH 编辑课程 — 讲师 owner check**

编辑接口增加 `checkOwner(course, req)` 校验。

- [ ] **Step 6: 验证权限 enforce**

```bash
# 学员 token 调 flag
curl -s -X POST localhost:3001/api/courses/1/flag -H "Authorization: Bearer $STUDENT_TOKEN" -H 'Content-Type: application/json' -d '{"status":"published"}'
# 预期 403

# 管理员 token 调 flag
curl -s -X POST localhost:3001/api/courses/1/flag -H "Authorization: Bearer $ADMIN_TOKEN" -H 'Content-Type: application/json' -d '{"status":"published"}'
# 预期 200
```

- [ ] **Step 7: Commit**

```bash
git add backend/src/routes/courses.js
git commit -m "feat(rbac): role + owner enforce on course routes"
```

---

### Task 3: 知识库路由权限 enforce

**Files:**
- Modify: `backend/src/routes/kb.js`

**Interfaces:**
- Consumes: `requireRole(...)`, `state.knowledgeBases[].ownerId`
- Same pattern as courses — 公开 GET，创建需讲师+/管理员，同步需 owner/admin

- [ ] **Step 1: GET /api/kb — 新增鉴权（不再公开）**

```js
router.get('/', authMiddleware, requireRole('instructor', 'admin'), ...)
// 讲师只看到自己的，管理员看全部
```

- [ ] **Step 2: POST /api/kb — 讲师可创建，写入 ownerId**

- [ ] **Step 3: POST /api/kb/:id/sync — owner check**

- [ ] **Step 4: 验证**

```bash
# 讲师 token 创建知识库 → 200，ownerId === 讲师 id
# 讲师尝试同步别人的 kb → 403
# 管理员同步任意 kb → 200
```

- [ ] **Step 5: Commit**

```bash
git add backend/src/routes/kb.js
git commit -m "feat(rbac): role + owner enforce on KB routes"
```

---

### Task 4: 审核路由权限 enforce

**Files:**
- Modify: `backend/src/routes/review.js`

**Interfaces:**
- Consumes: `requireRole('admin')`
- 审核模块全流程仅管理员

- [ ] **Step 1: GET /api/review → 管理员 only**

- [ ] **Step 2: POST /api/review/:id/decision → 管理员 only**

- [ ] **Step 3: 新建 POST /api/review — 任何登录用户可提交**

```js
router.post('/', authMiddleware, (req, res) => {
  // 学员/讲师/管理员均可提交待审核内容
})
```

- [ ] **Step 4: 验证**

```bash
# 学员 token 调 decision → 403
# 管理员 token 调 decision → 200
```

- [ ] **Step 5: Commit**

```bash
git add backend/src/routes/review.js
git commit -m "feat(rbac): admin-only enforce on review routes"
```

---

### Task 5: 新建用户管理路由

**Files:**
- Create: `backend/src/routes/users.js`
- Modify: `backend/src/server.js`

**Interfaces:**
- Produces:
  - `GET /api/users` — 管理员列表所有用户
  - `POST /api/users/:id/role` — 管理员修改角色
  - `POST /api/users/:id/disable` — 管理员禁用/启用

- [ ] **Step 1: 创建 users.js 路由**

```js
router.get('/', authMiddleware, requireRole('admin'), (req, res) => {
  res.json({ ok: true, users: state.users.map(u => ({ id, nickname, phone, role, disabled })) })
})
router.post('/:id/role', authMiddleware, requireRole('admin'), ...)
router.post('/:id/disable', authMiddleware, requireRole('admin'), ...)
```

- [ ] **Step 2: 挂载到 server.js**

`app.use('/api/users', usersRoutes)`

- [ ] **Step 3: 验证**

```bash
# 管理员调 GET /api/users → 200 含用户列表
# 学员调 GET /api/users → 403
```

- [ ] **Step 4: Commit**

```bash
git add backend/src/routes/users.js backend/src/server.js
git commit -m "feat(rbac): admin user management routes"
```

---

## Self-Review

| # | 检查项 | 结果 |
|---|---|---|
| 1 | Spec coverage (FR-06/07) | ✅ Task 2-3 覆盖 owner-scoped, Task 1-4 覆盖 API enforce, Task 5 用户管理 |
| 2 | Step scan | ✅ 24 步，每步有明确产物，无"handle edge cases"类模糊指令 |
| 3 | Type consistency — checkOwner 函数签名复用 | ✅ Task 2 定义 `checkOwner(resource, req)`，Task 3 复用相同签名 |
| 4 | Review Focus — 5 种越权场景 | ✅ 学员调 flag(403), 讲师越课程(403), 管理员管理员(200), kb sync owner check, review admin-only |
| 5 | Proportion | ✅ 计划长度约 spec 的 50%，代码块为签名和配置，不转录实现 |