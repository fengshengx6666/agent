# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Workflow

### 产物审核流程

任何文档（PRD、计划书、设计文档等）生成后必须执行两轮审核：

1. **AI 自审**：生成后立即进行自动化复核，检查内容完整性、逻辑一致性、与已有代码/架构的兼容性。自审结果记录在文档的「自审记录」章节中。
2. **用户审核**：AI 自审通过后，将文档呈现给用户。**必须等待用户明确回复"通过"或确认后方可进入下一阶段**（开发实现或提交）。

### 会话产物提交流程

每次会话结束时，所有属于本项目的产物（文档、代码、配置等）必须：

1. **提交到本地 Git 仓库**：`git add -A && git commit -m "<描述性提交信息>"`
2. **Push 到远程仓库**：`git push origin master`
3. 远程仓库地址：`https://github.com/fengshengx6666/agent.git`

会话结束前检查 `git status`，确认无遗漏的未提交文件。

```bash
# 后端（端口 3001）
cd backend && npm run dev          # 开发（--watch 自动重载）

# 前端（端口 5173，/api 代理 → 后端）
cd frontend && npm run dev         # Vite 开发服务器

# 前端生产构建
cd frontend && npm run build       # 输出到 frontend/dist
# 构建后后端直接启动即可托管全站（backend/src/server.js 有 catch-all 路由）
cd backend && npm start
```

## Architecture

### AI 对话流水线（两层 Fallback）

```
useAi.send()                          # 前端 composable
  ├─ fetch('/api/health') 探测后端
  │   ├─ 后端离线 → localMockStream()   # 前端 utils/mockAi.js 本地流式
  │   └─ 后端在线 → streamChat()         # 前端 fetch SSE 至 /api/chat/stream
  │
  └─ /api/chat/stream（后端 routes/chat.js）
        └─ difyChat()                    # services/dify.js
              ├─ 有 DIFY_API_KEY → 调用 Dify /chat-messages（SSE streaming）
              └─ 无 DIFY_API_KEY → 走 services/mockAi.js（本地 Mock 逐字流式）
```

**关键点**：无论走哪条路径，SSE 事件格式统一为 `status` → `delta` × N → `done`（或 `error`）。前端解析器（`api/index.js` 的 `streamChat`）无需区分来源。

### SSE 事件协议

| Event | Data | 触发时机 |
|---|---|---|
| `status` | `{"state":"prepare"}` | 准备回复（3.8） |
| `delta` | `{"delta":"增量文本"}` | 逐字追加（3.6） |
| `done` | `{"content":"完整","conversationId","finish"}` | 回复完成 |
| `error` | `{"message":"…"}` | 异常 |

### 课程卡片占位符

AI 回复通过 `::course:N::` 占位符嵌入课程推荐（如 `::course:1::`）。`MessageItem.vue` 将消息内容按此正则切分，文本部分用 marked 渲染，课程 ID 部分替换为 `<CourseCard>` Vue 组件。

`CourseCard` 读取 `chat.courseFlags[courseId]`（`'normal'|'published'|'offline'`）来决定 CTA 文案和徽标。管理员在 `AdminView.vue` 操作上下架后调用 `chat.setCourseFlag()` 同步状态，聊天卡片即时响应。

### 状态管理（Pinia）

- **`auth` store** (`store/auth.js`)：用户登录态、角色（学员/讲师/管理员），纯前端演示态无 JWT
- **`chat` store** (`store/chat.js`)：会话数组（localStorage 持久化）、流式状态（`streaming`/`typingHint`）、课程上下架标记（`courseFlags`）、跨页预填充（`prefill`，HomeView→ChatView 传递问题）
- **`useAi` composable**：管理 SSE 生命周期（`send`/`regen`/`cancel`/`loadOld`），将 `typingHint` 和 `streaming` 写入 chat store，使得 `ChatView` 和 `HomePanel` 的状态指示同步

### 后端 API 路由

| Route | 用途 |
|---|---|
| `POST /api/auth/login` | 登录（phone/code, username/pwd, wechat 三种模式） |
| `GET /api/courses` | 课程列表 + 上下架 flag |
| `POST /api/courses/:id/flag` | 修改课程上下架状态 |
| `GET/POST /api/kb` | 知识库列表 / 新建 |
| `POST /api/kb/:id/sync` | 同步知识库到 Dify（Mock 兜底） |
| `GET /api/review` | 待审核内容列表 |
| `POST /api/review/:id/decision` | 审核通过 / 驳回 |
| `POST /api/chat/stream` | **核心** SSE 流式对话 |

### 数据存储

后端使用进程内存（`services/state.js`），数据来源 `data/seeds.js`。前端会话数据持久化在 `localStorage`（key `xxy_sessions`）。演示账号同样在 `localStorage`。

### Dify 接入

设置环境变量 `DIFY_BASE_URL` + `DIFY_API_KEY` 后，后端 `services/dify.js` 的 `difyChat()` 会自动走真实 Dify `/chat-messages`（streaming）接口。

知识库同步（4.2）的 `routes/kb.js` 中 "同步 Dify" 目前是 Mock（`setTimeout` 模拟 1.8s 后状态切换为运行中）。真实接入需在 `routes/kb.js` 的 `POST /:id/sync` 中根据 `difyConfigured()` 调用 Dify dataset API。