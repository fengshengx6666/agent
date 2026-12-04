# 学研汇 · 在线学习平台 AI 助手 — API 文档

> **版本**：V1.1（V1.0 → V1.1：前后端联调后 Python 路由挂载 `/api` 前缀、消除 2 处响应差异，详见 §8）
> **日期**：2026-12-04
> **依据**：`docs/prd/PROJECT_PRD_V2.md`（V2.1）+ 两个后端的实际实现（Node `backend/` 与 Python `src/rbac/`）+ `docs/test/backend/*.md` 测试报告
> **规范**：遵循 OpenAPI（Swagger）风格组织 — Info / Servers / Security / Tags / Paths / Components Schemas
> **机读版**：Python 模块自带 OpenAPI JSON（`http://127.0.0.1:8000/openapi.json` 与交互式文档 `/docs`、`/redoc`）；本文档为其人工维护的超集

---

## 1. Info（概述）

学研汇平台当前包含 **两个并行后端**，API 契约保持一致（统一 `{ok, message}` 响应包裹与 JWT Bearer 认证）：

| 后端 | 技术栈 | 端口 | 路径前缀 | 覆盖范围 |
|---|---|---|---|---|
| **主后端（Node）** | Express + SSE | `3001` | `/api/*` | 全部端点（含 SSE 流式对话），前端 Vite 代理指向此服务 |
| **RBAC 模块（Python）** | FastAPI + SQLAlchemy | `8000` | `/api/*`（联调后与 Node 对齐） | 认证 / 用户 / 课程 / 知识库 / 审核 / 会话（无 SSE） |

迁移策略：前端按模块逐步从 Node 切到 Python —— **两后端路径完全一致（`/api/*`）**，切换仅需把 Vite 代理目标从 `:3001` 改为 `:8000`（除 SSE 外）；错误体、鉴权头、数据模型字段（camelCase）保持兼容。

## 2. Servers（基础地址）

| 环境 | 主后端（Node） | RBAC 模块（Python） |
|---|---|---|
| 开发 | `http://localhost:3001`（前端经 Vite 代理 `/api`） | `http://127.0.0.1:8000` |
| 生产 | `backend npm start` 托管全站（catch-all 静态托管） | 待部署 |

Python 模块交互式文档：`/docs`（Swagger UI）、`/redoc`（ReDoc）、`/openapi.json`（机读 OpenAPI 3.1）。

## 3. Security（认证）

**方案**：JWT Bearer（HS256，7 天有效期）

```
Authorization: Bearer <token>
```

- 签发：`POST /auth/login` 成功后返回 `{ token, user }`
- Payload：`{ sub: "<user.id>", uid, role: "学员|讲师|管理员", nickname, iat, exp }` —— 不含密码等敏感字段
- 密钥：环境变量 `JWT_SECRET`（Node）/ `RBAC_JWT_SECRET`（Python），开发默认 `xxy-dev-secret`（NFR-01）
- **401 全局约定**：无 token / 伪造 / 过期 → `401 { ok:false, message, unauthorized:true }`；前端 `api/index.js` 拦截 401 → 清除登录态 → 弹出登录弹窗（NFR-04）

**演示账号**（密码任意，`testuser` 已禁用）：

| username | 手机号 | 角色 |
|---|---|---|
| `admin` | 13700005678 | 管理员 |
| `wanglaoshi` | 13900001234 | 讲师 |
| `xiaoming` | 13800008888 | 学员 |
| `testuser` | 13600000000 | 学员（禁用，登录 403） |

> ⚠️ 演示态说明：MVP 阶段 **任意密码可登录**（`password_hash` 校验未启用，与 Node 后端行为一致）；手机验证码固定 `123456`。

## 4. 通用约定

### 4.1 响应包裹

```jsonc
// 成功
{ "ok": true, /* ...业务字段 */ }
// 失败
{ "ok": false, "message": "错误描述" }        // 401 时额外携带 "unauthorized": true
```

### 4.2 HTTP 状态码

| 码 | 场景 |
|---|---|
| 200 | 成功 |
| 400 | 参数校验失败 / 业务校验（验证码错、重复处理、非法角色、不能禁用自己、同步进行中） |
| 401 | 未登录 / token 伪造或过期（`unauthorized: true`） |
| 403 | 权限不足（角色门控 / owner 越权）/ 账号已被禁用 |
| 404 | 资源不存在 |

Python 模块的 schema 校验失败（FastAPI 默认 422）已由全局异常处理器转换为 **400** 与 Node 对齐。

### 4.3 时间格式

`created_at` / `updated_at` 等统一字符串：日期 `YYYY-MM-DD`，日期时间 `YYYY-MM-DD HH:MM(:SS)`（本地时间）。

---

## 5. Components — Schemas（数据模型）

### User（公开用户对象）

| 字段 | 类型 | 说明 |
|---|---|---|
| id | int | 用户唯一 id（JWT `sub`） |
| nickname | string | 昵称 |
| phone | string \| null | 掩码手机号 `138****8888` |
| username | string \| null | 账号 |
| wechat_openid | string \| null | 微信凭证（仅 Python 返回） |
| avatar | string \| null | 头像 |
| role | `"学员"` \| `"讲师"` \| `"管理员"` | 角色（RBAC 唯一来源） |
| disabled | bool | 禁用标记（仅 Python /users 列表返回） |
| created_at | string | 注册时间 |
| stats | object | Node 登录响应附带：`{lessons:137, hours:24.5, streak:7}`（演示值） |

### Course

| 字段 | 类型 | 说明 |
|---|---|---|
| id | int | |
| title / short | string | 标题 / 卡片短标题 |
| category | string | 分类（默认 `未分类`） |
| emoji / gradient | string | 卡片样式 |
| description | string \| null | |
| progress | int 0–100 | 演示态学习进度 |
| lessons | int | 课时数 |
| level | `"入门"` \| `"中级"` \| `"进阶"` | |
| price | int（元）/ free | bool | |
| **authorId** | int \| null | **owner-scoped 创建者；null = 平台课程** |
| flag | `"normal"` \| `"published"` \| `"offline"` | 上下架（聊天卡片联动） |
| updatedAt | string | |

### KnowledgeBase

| 字段 | 类型 | 说明 |
|---|---|---|
| id / name | int / string | |
| difyId | string \| null | Dify dataset id（新建自动生成 `kb_new_<id>`） |
| **ownerId** | int \| null | **owner-scoped 创建者；null = 平台知识库** |
| docCount | int | |
| status | `"草稿"` \| `"同步中"` \| `"运行中"` \| `"异常"` | |
| updatedAt | string | |

### ReviewItem

| 字段 | 类型 | 说明 |
|---|---|---|
| id / type / title / content | | type ∈ `课程资料/问答帖/知识库文档` |
| submittedBy | int \| null | 提交者（null=匿名） |
| status | `"待审核"` \| `"已通过"` \| `"已驳回"` | |
| reviewedBy / reviewedAt / reviewNote | | 审核决策审计字段 |
| user / time | string | 展示字段（`用户1` / 提交时间） |

### ChatSession / ChatMessage（Python RBAC 模块）

| ChatSession | 类型 | ChatMessage | 类型 |
|---|---|---|---|
| id | int | id | int |
| userId | int | sessionId | int |
| title | string | role | `user` \| `assistant` \| `system` |
| difyConversationId | string \| null | content | string（assistant 含 `::course:N::` 原文） |
| createdAt | string | courseRefs | int[] \| null（解析出的课程 id） |
| | | createdAt | string |

会话删除为**软删**（`deleted_at`），列表默认过滤；管理员审计视图可跨用户查看活跃会话。

---

## 6. Paths — 端点详单

> 标注约定：**[N]** = Node 主后端（`/api` 前缀，:3001）；**[P]** = Python RBAC 模块（无前缀，:8000）。两后端均实现的端点列出行为差异。

### 6.1 Health（公开）

#### `GET /health`

| | [N] `GET /api/health` | [P] `GET /api/health`（`/health` 别名保留，裸端口探活用） |
|---|---|---|
| 权限 | 公开 | 公开 |
| 响应 | `{ok:true, dify:bool}`（Dify 是否已配置） | `{ok:true, rbac:true}` |

---

### 6.2 Auth 认证

#### `POST /auth/login` — 登录并签发 JWT

| | 说明 |
|---|---|
| 权限 | 公开 |
| [N] | `POST /api/auth/login` |
| [P] | `POST /api/auth/login` |

**请求体**（三种模式二选一）：

```jsonc
{ "phone": "13800008888", "code": "123456" }        // 手机验证码（演示固定 123456）
{ "username": "admin", "password": "x" }            // 账号密码（演示态任意密码）
{ "wechat": true }                                   // 微信扫码（演示）
```

**响应 200**：

```jsonc
{
  "ok": true,
  "token": "<JWT>",
  "user": { "id": 3, "nickname": "运营小美", "phone": "137****5678",
            "username": "admin", "role": "管理员", "disabled": false, ... }
}
```

**错误**：

| 码 | 场景 | 差异 |
|---|---|---|
| 400 | 验证码不正确 / 缺密码 | 一致 |
| 403 | 账号已被禁用 | 一致（message: `账号已被禁用，请联系管理员`） |
| 404 | 用户不存在 | [P] 手机号精确匹配，查不到 404；[N] 演示兜底返回首个用户 |
| 400 | 空请求体（无登录方式） | [N] 400 `请选择登录方式`；[P] 400 `参数错误` |

#### `GET /auth/me` — 当前登录用户

| | 说明 |
|---|---|
| 权限 | 登录（Bearer） |
| 响应 200 | `{ ok:true, user: User }` |
| 错误 | 401 未登录/失效；404 用户不存在 |

---

### 6.3 Users 用户管理（FR-05，仅管理员）

#### `GET /users` — 用户列表

| | 说明 |
|---|---|
| 权限 | 管理员 |
| 响应 200 | `{ ok:true, users: [{ id, nickname, phone(掩码), role, disabled, created_at }] }` |
| 错误 | 401 / 403（学员、讲师） |

#### `POST /users/{id}/role` — 修改用户角色

| | 说明 |
|---|---|
| 权限 | 管理员 |
| 请求体 | `{ "role": "学员" | "讲师" | "管理员" }` |
| 响应 200 | `{ ok:true, user }`（角色变更需该用户**重新登录**生效——JWT 无状态） |
| 错误 | 400 非法角色；404 用户不存在 |

#### `POST /users/{id}/disable` — 禁用 / 启用切换

| | 说明 |
|---|---|
| 权限 | 管理员 |
| 请求体 | 无 |
| 响应 200 | `{ ok:true, user }`（`disabled` 翻转） |
| 错误 | 400 不能禁用自己；404 用户不存在 |

---

### 6.4 Courses 课程（FR-06/07 + V2.1 Option A）

#### `GET /courses` — 课程列表

| | 说明 |
|---|---|
| [N] 权限 | **公开**（optionalAuth：讲师 token → 仅自己的 + 平台课程；其余全量） |
| [P] 权限 | **公开**（V1.1 联调对齐：讲师 token → 仅自己的 + 平台课程；其余全量） |
| 响应 200 | `{ ok:true, courses: [Course] }` |

#### `POST /courses` — 创建课程

| | 说明 |
|---|---|
| 权限 | 讲师 / 管理员（学员 403） |
| 请求体 | `{ title*, category?, emoji?, gradient?, description?, lessons?, level?, price?, free? }` |
| owner 规则 | `authorId` **服务端写入**：讲师 → 自己；管理员 → `null`（平台课程）。客户端传值被忽略（api-enforce-plan 约束） |
| 响应 200 | `{ ok:true, course: Course }` |
| 错误 | 401 / 403；400 title 为空 |

#### `POST /courses/{id}` — 编辑课程

| | 说明 |
|---|---|
| 权限 | 讲师（仅自己的）/ 管理员（绕过 owner 校验） |
| 请求体 | `{ title?, short?, category?, level?, price?, free?, emoji?, gradient? }`（部分更新） |
| 响应 200 | `{ ok:true, course }` |
| 错误 | 403 `只能编辑自己创建的课程`；404 课程不存在 |

#### `POST /courses/{id}/flag` — 上架 / 下架（管理员）

| | 说明 |
|---|---|
| 权限 | 管理员（讲师、学员 403） |
| 请求体 | `{ "status": "normal" | "published" | "offline" }` |
| 联动 | flag 变更实时同步 AI 聊天课程卡片（chat.setCourseFlag） |
| 响应 200 | `{ ok:true, course }` |
| 错误 | 400 非法状态；404 课程不存在 |

---

### 6.5 KB 知识库（Dify）

#### `GET /kb` — 知识库列表

| | 说明 |
|---|---|
| 权限 | 公开（optionalAuth）：讲师 → 仅自己的；学员 → 空数组；匿名 / 管理员 → 全量 |
| 响应 200 | `{ ok:true, difyConfigured: bool, bases: [KnowledgeBase] }`（[P] V1.1 起同样返回 `difyConfigured: false`） |

#### `POST /kb` — 创建知识库（讲师/管理员）

| | 说明 |
|---|---|
| 请求体 | `{ "name": "..." }`（空则自动命名 `新知识库 N`） |
| owner 规则 | 讲师 → `ownerId=自己`；管理员 → `null`；初始状态 `草稿` |
| 响应 200 | `{ ok:true, kb }` |
| 错误 | 401 / 403（学员） |

#### `POST /kb/{id}/sync` — 同步到 Dify（讲师仅限自己的）

| | 说明 |
|---|---|
| 权限 | 讲师（owner 校验）/ 管理员 |
| 行为 | 未配置 Dify → Mock（[N] 1.8s 后自动 `运行中` + docCount 增长；[P] 置 `同步中`） |
| 响应 200 | `{ ok:true, kb, message:"同步任务已提交（Mock 模式）" }` |
| 错误 | 400 同步进行中；403 `只能操作自己创建的知识库`；404 知识库不存在 |

---

### 6.6 Review 内容审核（§3.2.3）

#### `GET /review` — 审核列表（仅管理员）

| | 说明 |
|---|---|
| 响应 200 | `{ ok:true, items: [ReviewItem] }` |
| 错误 | 401 / 403 |

#### `POST /review/submit` — 提交待审核内容（仅 [P]）

| | 说明 |
|---|---|
| 权限 | 任意登录用户 |
| 请求体 | 无（MVP 占位实现：创建 `type=问答帖, title=（待补充）` 的待审核条目） |
| 响应 200 | `{ ok:true, item }` |

#### `POST /review/{id}/decision` — 通过 / 驳回（仅管理员）

| | 说明 |
|---|---|
| 请求体 | `{ "pass": true|false, "note": "驳回原因（可选）" }` |
| 响应 200 | `{ ok:true, item }`（status → `已通过`/`已驳回`，记录 reviewedBy/reviewedAt/reviewNote） |
| 错误 | 400 该条目已处理；404 条目不存在 |

---

### 6.7 Chat / Sessions AI 对话

#### `POST /chat/stream` — SSE 流式对话（仅 [N]，核心）

| | 说明 |
|---|---|
| 权限 | 登录（Bearer；V2 RBAC 前匿名可用，现 401） |
| 请求体 | `{ question*, conversationId?, user?, sessionId? }` |
| 响应 | `text/event-stream`，见下表事件协议 |
| 降级 | 后端离线 → 前端 `localMockStream()` 本地流式（协议一致） |

**SSE 事件协议**（前端 `api/index.js` 解析器统一处理）：

| Event | Data | 触发时机 |
|---|---|---|
| `status` | `{"state":"prepare"}` | 准备回复（需求 3.8） |
| `delta` | `{"delta":"增量文本"}` | 逐字追加（需求 3.6） |
| `done` | `{"content":"完整","conversationId","finish"}` | 回复完成 |
| `error` | `{"message":"…"}` | 异常 |

AI 回复中的 `::course:N::` 占位符由前端 `MessageItem.vue` 渲染为课程卡片。

#### 会话管理（仅 [P]，§3.2.4 权限矩阵；实际路径带 `/api` 前缀，如 `GET /api/sessions`）

| 端点 | 权限 | 说明 |
|---|---|---|
| `GET /sessions` | 登录 | 本人活跃会话（软删过滤）；管理员 → 全部用户 |
| `POST /sessions` | 登录 | `{ title?, dify_conversation_id? }` → 建会话 |
| `DELETE /sessions/{id}` | 本人 / 管理员 | 软删（消息保留供审计） |
| `GET /sessions/{id}/messages` | 本人 / 管理员（查看） | 按 id 升序返回消息 |
| `POST /sessions/{id}/messages` | 本人 | `{ role*, content*, course_refs?: int[] }`（role ∈ user/assistant/system） |
| `GET /sessions/all` | 管理员 | 跨用户审计视图（未列入 OpenAPI schema，实际可用） |

会话跨用户访问：查看类端点管理员放行；写入他人会话 403；普通用户访问他人会话 403。

---

## 7. 权限矩阵（端点级汇总）

| 端点 | 匿名 | 学员 | 讲师 | 管理员 |
|---|---|---|---|---|
| GET /health | ✅ | ✅ | ✅ | ✅ |
| POST /auth/login | ✅ | ✅ | ✅ | ✅ |
| GET /auth/me | 401 | ✅ | ✅ | ✅ |
| GET /users | 401 | 403 | 403 | ✅ |
| POST /users/:id/role · /disable | 401 | 403 | 403 | ✅ |
| GET /courses | ✅（两后端公开） | ✅ | ✅（过滤） | ✅ |
| POST /courses | 401 | 403 | ✅（写 authorId） | ✅（平台课程） |
| POST /courses/:id | 401 | 403 | ✅ 仅自己 | ✅ |
| POST /courses/:id/flag | 401 | 403 | 403 | ✅ |
| GET /kb | ✅ 全量 | ✅ 空 | ✅ 仅自己 | ✅ 全量 |
| POST /kb · /kb/:id/sync | 401 | 403 | ✅（sync 仅自己） | ✅ |
| GET /review | 401 | 403 | 403 | ✅ |
| POST /review/submit | 401 | ✅ | ✅ | ✅ |
| POST /review/:id/decision | 401 | 403 | 403 | ✅ |
| POST /chat/stream | 401 | ✅ | ✅ | ✅ |
| 会话管理（/sessions） | 401 | ✅ 本人 | ✅ 本人 | ✅ 本人+审计 |

## 8. 自审记录

| # | 检查项 | 结果 |
|---|---|---|
| 1 | 两后端行为差异 | ✅ V1.1 联调后已消除 2 处（GET /courses 鉴权级别、GET /kb difyConfigured）；剩余 1 处：登录 404 兜底策略（[N] 未知手机号兜底首个用户，[P] 严格 404）—— 属设计差异，保留并标注 |
| 2 | 端点与实现一致 | ✅ Python 端以 `app.openapi()` 导出的 21 条路径逐一核对；`/sessions/all` 因 include_in_schema=False 未列出但实际可用，文档已补充说明 |
| 3 | 响应/错误体与前端兼容 | ✅ 统一 `{ok,message,unauthorized}` 包裹；Python 全局异常处理器已将 422 归一为 400 |
| 4 | SSE 协议与 CLAUDE.md 一致 | ✅ status/delta/done/error 四事件 + `::course:N::` 占位符说明；联调实测事件序列正确（V1.1 修复 Node 18+ `req.on('close')` 语义变更导致的流卡死，见联调报告 #3） |
| 5 | 权限矩阵与 PRD §3.2 对齐 | ✅ 端点级汇总表与 FR-07 验收标准一致 |
| 6 | 引用 PRD V3 | ⚠️ `docs/prd/PROJECT_PRD_V3.md` 不存在（仓库仅 V2/V2.1），本文档以 V2 + 实际代码为准；若后续补充 V3 需回归核对 |
| 7 | 联调回归 | ✅ V1.1 经 Vite 代理全链路 41/41 PASS（Node）+ Python `/api` 对齐 18/18 PASS；pytest 36/36；前端 build 无错误 |

---

> ✅ **V1.1 已随前后端联调完成并回归验证。审核通过后 commit + push。**
