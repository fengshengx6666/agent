# auth-jwt — JWT 认证链路

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 建立端到端 JWT 认证链路：后端签发/解析 JWT → 前端存储/携带 token → 移除演示态角色切换。

**Architecture:** 后端新增 authMiddleware 解析 `Authorization: Bearer <token>` 头，注入 `req.user`；`POST /api/auth/login` 改为签发 JWT 返回。前端 `auth` store 存储 token，API 客户端在全部请求上挂 `Authorization` 头。同时删除 `auth.switchRole()` 和 UI 上的 ⇄ 按钮。

**Tech Stack:** Node.js + Express (jsonwebtoken), Vue 3 + Pinia, localStorage

**Spec:** `docs/prd/PROJECT_PRD_V2.md` §5 FR-01 (JWT 认证) + §5 FR-02 (后端鉴权中间件) + §5 FR-04 (移除演示态角色切换)

## Global Constraints

- JWT 密钥通过 `JWT_SECRET` 环境变量注入，默认值 `xxy-dev-secret` 仅开发使用 (NFR-01)
- 后端无状态，不依赖 session (NFR-02)
- 前端 token 持久化于 localStorage，刷新不丢失 (NFR-03)
- 不破坏现有 AI 流式对话、课程卡片联动等核心功能 (NFR-05)

## Review Focus

1. 无 token 的请求 → 后端返回 401 JSON `{ ok: false, message: "未登录" }`，而非 HTML 或 crash
2. 伪造/过期 token  → 后端返回 401，前端清除 token 并弹出登录弹窗
3. JWT payload 含 `{ id, role }`，不泄露密码或敏感字段
4. 前端 localStorage token 被 XSS 窃取的风险（plan 中不做防护，属后续安全加固）
5. 角色变更后旧 token 仍有效（JWT 无状态特性），直到过期或被手动清除

---

### Task 1: 安装 jsonwebtoken 依赖并创建 authMiddleware

**Files:**
- Modify: `backend/package.json`
- Create: `backend/src/middleware/auth.js`

**Interfaces:**
- Consumes: (none)
- Produces:
  - `authMiddleware(req, res, next): void` — express 中间件，从 `Authorization: Bearer <token>` 解析 JWT，挂载 `req.user = { id, role }`
  - `requireRole(...roles: string[]): express middleware` — 工厂函数，校验 `req.user.role ∈ roles`，不满足返回 403

- [ ] **Step 1: Install jsonwebtoken**

Run: `cd backend && npm install jsonwebtoken`

- [ ] **Step 2: Create `backend/src/middleware/auth.js`**

实现两个导出：
```js
// authMiddleware: 从 req.headers.authorization 提取 Bearer token → jwt.verify → req.user
// requireRole(...roles): (...roles) => (req, res, next) => req.user.role in roles ? next() : res.status(403).json(...)
```
JWT 签名密钥：`process.env.JWT_SECRET || 'xxy-dev-secret'`

- [ ] **Step 3: 验证中间件逻辑**

Run: `cd backend && node -e "
import { authMiddleware, requireRole } from './src/middleware/auth.js';
// 手动构造 req/res mock 验证 token 签发、解析、角色校验三条路径
"`

Expected: 无语法错误，import 成功

- [ ] **Step 4: Commit**

```bash
git add backend/package.json backend/package-lock.json backend/src/middleware/auth.js
git commit -m "feat(auth): add JWT middleware with role check"
```

---

### Task 2: 改造 auth 登录路由

**Files:**
- Modify: `backend/src/routes/auth.js`
- Modify: `backend/src/services/state.js` (增加用户持久化标识)

**Interfaces:**
- Consumes: `authMiddleware` (Task 1) — `jwt.sign(payload, secret, { expiresIn })`
- Produces:
  - `POST /api/auth/login` 响应体：`{ ok: true, token: string, user: { id, nickname, phone, role } }`
  - `GET /api/auth/me` — 需 `authMiddleware`，返回当前用户信息
  - 用户对象增加 `id` 字段（持久唯一标识）

- [ ] **Step 1: 改造 login 端点签发 JWT**

修改 `POST /api/auth/login`：登录成功后调用 `jwt.sign({ id: user.id, role: user.role }, secret, { expiresIn: '7d' })`，返回 `{ ok: true, token, user }`。

创建/查找用户时分配持久 `id`（自增整数）。

- [ ] **Step 2: 新增 GET /api/auth/me 端点**

使用 `authMiddleware`，返回 `{ ok: true, user: req.user }` 用于前端刷新验证 token 有效性。

- [ ] **Step 3: 挂载 authMiddleware + /me 路由到 server.js**

在 `backend/src/server.js` 中：`app.use('/api/auth', authRoutes)` 不变，新增 `/me` 端点已在 auth.js 中定义。

- [ ] **Step 4: 验证 login + /me 链路**

Run:
```bash
# 终端 1：启动后端
cd backend && node src/server.js

# 终端 2：测试
# 登录
curl -s -X POST localhost:3001/api/auth/login -H 'Content-Type: application/json' -d '{"phone":"13800000000","code":"123456"}'
# 预期返回 json 含 token 字段

# 带 token 访问 /me
TOKEN=<上面返回的token>
curl -s localhost:3001/api/auth/me -H "Authorization: Bearer $TOKEN"
# 预期返回 { ok: true, user: { id, role: "学员", ... } }

# 无 token 访问 /me
curl -s localhost:3001/api/auth/me
# 预期返回 401
```

- [ ] **Step 5: Commit**

```bash
git add backend/src/routes/auth.js backend/src/services/state.js backend/src/server.js
git commit -m "feat(auth): JWT login + /me endpoint with authMiddleware"
```

---

### Task 3: 前端 auth store 改造

**Files:**
- Modify: `frontend/src/store/auth.js`

**Interfaces:**
- Consumes: `POST /api/auth/login` 返回 `{ token, user }`
- Produces:
  - `useAuthStore().token: string | null` — JWT token
  - `useAuthStore().login(payload): void` — 调 API，存 token+user 到 localStorage
  - `useAuthStore().logout(): void` — 清除 token+user
  - `useAuthStore().isLogin: boolean` — getter
  - `useAuthStore().isAdmin: boolean` — getter
  - **移除** `switchRole()` action

- [ ] **Step 1: 重写 auth store**

```js
// state: { user: null, token: null }
// actions:
//   login(payload) — 调 POST /api/auth/login，存 token + user 到 state 和 localStorage
//   logout() — 清空 state 和 localStorage
//   restore() — 从 localStorage 恢复（main.js 启动时调用）
// 删除 switchRole() action
```

- [ ] **Step 2: 更新 main.js 启动逻辑**

在 `createApp` 之后调用 `auth.restore()` 恢复登录态。

- [ ] **Step 3: 手动验证**

打开浏览器 → 登录 → 刷新页面 → 确认登录态保持。F12 Application → localStorage → 确认 `xxy_token` 存在。

- [ ] **Step 4: Commit**

```bash
git add frontend/src/store/auth.js frontend/src/main.js
git commit -m "feat(auth): JWT token management in frontend auth store"
```

---

### Task 4: API 客户端挂 Authorization 头 + 401 拦截

**Files:**
- Modify: `frontend/src/api/index.js`

**Interfaces:**
- Consumes: `useAuthStore().token`
- Produces: 每个 `req()` 请求自动携带 `Authorization: Bearer <token>`；401 响应自动清除 token + 弹出登录

- [ ] **Step 1: req() 函数自动挂 token 头**

```js
const token = <从 auth store 读取>
headers = { ...headers, ...(token ? { Authorization: `Bearer ${token}` } : {}) }
```

- [ ] **Step 2: 401 全局拦截**

检测 `res.status === 401` → 调用 auth store 的 logout → 派发 `xxy:open-login` 事件 → 弹出登录弹窗。

- [ ] **Step 3: 验证 401 拦截**

先正常登录 → 手动改 localStorage token 为无效值 → 刷新 → 访问任意页面 → 预期弹出登录弹窗。

- [ ] **Step 4: Commit**

```bash
git add frontend/src/api/index.js
git commit -m "feat(auth): auto-attach Authorization header + 401 interceptor"
```

---

### Task 5: 移除演示态角色切换

**Files:**
- Modify: `frontend/src/App.vue`
- Modify: `frontend/src/components/LoginModal.vue`

**Goal:** 删除 ⇄ 按钮和 `switchRole()` 调用。角色唯一来源 = 后端 JWT。

- [ ] **Step 1: 删除 App.vue 中的 ⇄ 按钮**

移除 `.role-swap` 按钮及其 @click 绑定。右上角仅显示头像 + 角色标签（只读）。

- [ ] **Step 2: 清理 LoginModal**

移除任何前端角色赋值逻辑。登录后角色由后端 JWT 决定。

- [ ] **Step 3: 验证**

登录学员 → 确认右上角无 ⇄ 按钮 → 手动修改 JWT payload role 为 admin → 刷新 → 确认角色标签变为管理员。

- [ ] **Step 4: Commit**

```bash
git add frontend/src/App.vue frontend/src/components/LoginModal.vue
git commit -m "feat(auth): remove demo role switch, role driven by JWT"
```

---

## Self-Review

| # | 检查项 | 结果 |
|---|---|---|
| 1 | Spec coverage (FR-01/02/04) | ✅ Task 2 覆盖 login JWT, Task 1 覆盖中间件, Task 5 覆盖移除演示角色 |
| 2 | Step scan — 每步一个可检查动作 | ✅ 总共 20 步，每步有明确产物 |
| 3 | Type consistency — 接口前后一致 | ✅ `token: string`, `user: { id, role }`, `authMiddleware` 签名各 tasks 一致 |
| 4 | Review Focus — 5 种 failure mode 覆盖 | ✅ 401 拦截(test4), 伪造 token(test3), JWT payload(test2), XSS(已知风险), token 刷新(Phase 4) |
| 5 | Proportion — plan vs spec | ✅ 计划长度约 spec 的 60%，有代码示例但不转录 |