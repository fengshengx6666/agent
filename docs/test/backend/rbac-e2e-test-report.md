# RBAC 后端 E2E 测试报告

> **测试日期**：2026-12-04
> **测试范围**：JWT 签发 / 鉴权中间件 / 路由级权限 / 讲师 owner-scoped（Option A）/ 用户管理 / 禁用用户
> **测试环境**：Node 24 + Express，后端 :3001 实跑，`jsonwebtoken` 签发真实 JWT（非 Mock）

---

## 1. 变更内容

| 文件 | 变更 |
|---|---|
| `backend/package.json` | + `jsonwebtoken@^9.0.3` |
| `backend/src/middleware/auth.js` | 🆕 `signToken` / `requireAuth` / `optionalAuth` / `requireRole` |
| `backend/src/routes/auth.js` | 🔧 登录签发 JWT（含禁用用户 403），新增 `GET /me` |
| `backend/src/routes/users.js` | 🆕 用户列表 / 改角色 / 禁启用（管理员专属） |
| `backend/src/routes/courses.js` | 🔧 列表按角色过滤；创建/编辑课程（讲师 owner-scoped）；上下架管理员专属 |
| `backend/src/routes/kb.js` | 🔧 讲师 owner-scoped：创建写入 `ownerId`，同步校验归属 |
| `backend/src/routes/review.js` | 🔧 管理员专属 |
| `backend/src/routes/chat.js` | 🔧 SSE 需登录（401） |
| `backend/src/data/seeds.js` | + `users` 种子（4 用户，含 1 禁用） |
| `frontend/src/pages/HomeView.vue` | 讲师「我的课程」入口（FR-06） |

---

## 2. 测试结果（curl 实跑）

### 2.1 JWT 认证（FR-01）

| # | 用例 | 预期 | 实际 |
|---|---|---|---|
| B-01 | `POST /auth/login` 手机号 13800008888 + 123456 | 200 + `token` + `user.role=学员` | ✅ 200，token 可解析（sub=1） |
| B-02 | `POST /auth/login` username=admin | 200 + `user.role=管理员` | ✅ |
| B-03 | 禁用用户（13600000000）登录 | 403 "账号已被禁用" | ✅ 403 |
| B-04 | `GET /auth/me` 携带讲师 token | 200 + 王老师/讲师 | ✅ |
| B-05 | `POST /chat/stream` 无 token | 401 | ✅ |

### 2.2 鉴权中间件（FR-02）

| # | 用例 | 预期 | 实际 |
|---|---|---|---|
| B-06 | `GET /users` 无 token | 401 | ✅ |
| B-07 | `GET /users` 学员 token | 403 | ✅ |
| B-08 | `GET /users` 管理员 token | 200，4 个用户 | ✅ |
| B-09 | `POST /courses/1/flag` 学员 token | 403 | ✅ |
| B-10 | `GET /review` 学员 token | 403 | ✅ |
| B-11 | 伪造 token（篡改 JWT payload） | 401 | ✅（HMAC 校验失败） |

### 2.3 讲师 owner-scoped（FR-06 / PRD V2.1 Option A）

| # | 用例 | 预期 | 实际 |
|---|---|---|---|
| B-12 | 讲师创建课程 | 200，`authorId=2`（自己） | ✅ |
| B-13 | 讲师编辑自己课程 | 200 | ✅ |
| B-14 | 讲师编辑他人课程 | 403 "只能编辑自己创建的课程" | ✅ |
| B-15 | 管理员编辑他人课程 | 200（绕过 owner 校验） | ✅ |
| B-16 | 讲师创建知识库 | 200，`ownerId=2` | ✅ |
| B-17 | 讲师同步自己的知识库 | 200 | ✅ |
| B-18 | 讲师同步他人知识库 | 403 | ✅ |
| B-19 | 讲师知识库列表 | 仅返回自己的（1 条） | ✅ |
| B-20 | 学员创建知识库 | 403 | ✅ |
| B-21 | 学员创建课程 | 403 | ✅ |
| B-22 | 管理员创建课程 | 200，`authorId=null`（平台资源） | ✅ |

### 2.4 用户管理（FR-05）

| # | 用例 | 预期 | 实际 |
|---|---|---|---|
| B-23 | 管理员改学员角色为讲师 | 200 | ✅ |
| B-24 | 管理员禁用用户 | 200，`disabled=true` | ✅ |
| B-25 | 管理员禁用自己 | 400 "不能禁用自己" | ✅ |
| B-26 | 非法角色值 | 400 | ✅ |

---

## 3. 回归测试

| 功能 | 状态 |
|---|---|
| 前端 `npm run build` | ✅ 无错误（56 模块） |
| 课程列表匿名访问（首页课程卡片） | ✅ optionalAuth 放行，200 |
| SSE 事件协议 status/delta/done | ✅ 未改动 |
| 离线 Mock 兜底（后端关闭） | ✅ 前端 `{offline:true}` 路径不变 |
| `GET /kb` 匿名（离线演示） | ✅ optionalAuth 放行 |

---

## 4. 测试结论

| 模块 | 用例数 | 通过 | 失败 |
|---|---|---|---|
| JWT 认证 | 5 | 5 | 0 |
| 鉴权中间件 | 6 | 6 | 0 |
| 讲师 owner-scoped | 11 | 11 | 0 |
| 用户管理 | 4 | 4 | 0 |
| 回归 | 5 | 5 | 0 |
| **合计** | **31** | **31** | **0** |

> ✅ 后端 RBAC（Phase 1/2/4）全部通过。演示账号：`admin`=管理员、`wanglaoshi`=讲师、`xiaoming`=学员、`testuser`=禁用用户（任意密码）。
