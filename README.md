# 学研汇 · 在线学习平台 AI 助手

## 技术栈

| 层 | 选型 |
| --- | --- |
| 前端 | Vue 3 + Vite + Pinia + vue-router |
| 后端 | Node.js + Express（SSE 流式） |
| AI 服务 | **Dify 对接层**（配置 `DIFY_BASE_URL` + `DIFY_API_KEY`）<br>未配置时降级为本地 Mock 兜底 |
| 存储 | 进程内存（演示用，生产替换为 SQLite/Postgres） |

## 快速启动

```bash
# 1. 后端（端口 3001）
cd backend
npm install
npm run dev           # 开发热重载

# 2. 前端（端口 5173，自动代理 /api → 后端）
cd frontend
npm install
npm run dev
```

浏览器打开 **http://localhost:5173**

## 需求覆盖

| 模块 | 状态 |
| --- | --- |
| 1.1 手机验证码登录（演示固定 123456） | ✅ |
| 1.1 账号密码登录 | ✅ |
| 1.2 微信扫码（演示模拟） | ✅ |
| 1.3 个人中心（头像+昵称+学习统计） | ✅ |
| 1.4 角色权限（学员/讲师/管理员，右上角 ⇄ 切换） | ✅ |
| 2.1 学习进度概览（课程卡片+进度条） | ✅ |
| 2.2 快捷入口（AI 助理/快速提问/问答社区） | ✅ |
| 2.3 嵌入式聊天面板（首页右下角抽屉） | ✅ |
| 3.1 多轮对话（上下文记忆，localStorage 持久化） | ✅ |
| 3.2 热门问题推荐（可点击快捷填充） | ✅ |
| 3.3 输入联想搜索（课程/问题） | ✅ |
| 3.4 AI 回复展示（Markdown 富文本 + 课程卡片 + 外部链接 + 购买引导） | ✅ |
| 3.5 AI 回复操作（复制/重新生成/点赞踩/分享） | ✅ |
| 3.6 流式输出（SSE 逐字展示） | ✅ |
| 3.7 历史对话管理（侧栏：新建/切换/删除/下拉加载更多） | ✅ |
| 3.8 AI 回复状态提示（准备回复/回复中） | ✅ |
| 4.1 课程管理（上下架，聊天卡片实时联动） | ✅ |
| 4.2 知识库管理（Dify 预留接口 + Mock 同步演示） | ✅ |
| 4.3 内容审核（通过/驳回） | ✅ |

## Dify 真实接入

在后端环境变量中设置：

```bash
DIFY_BASE_URL=https://api.dify.ai/v1    # 或自建地址
DIFY_API_KEY=app-xxxxxxxxxxxxxxxx
```

启动后端后会自动走 Dify `/chat-messages`（带 `response_mode: streaming`），
前端 SSE 解析与 Mock 模式完全一致，无需改动。

知识库管理（4.2）：PATCH `/v1/datasets/:id` 同步文档，待后端 `routes/kb.js` 中
`difyConfigured()` 分支对接真实 `fetch()`。

## 项目结构

```
backend/
  src/server.js          express 入口，CORS + SSE + 静态托管
  src/routes/            auth / courses / kb / review / chat（SSE 流式）
  src/services/dify.js   Dify 客户端（fetch + ReadableStream SSE，Mock 兜底）
  src/services/mockAi.js 本地 AI 回复生成
  src/data/seeds.js      课程/知识库/审核种子数据

frontend/
  src/pages/             HomeView / ChatView / AdminView
  src/components/        MessageItem / CourseCard / HomePanel / LoginModal / Toast
  src/store/             Pinia：auth + chat（含会话 localStorage 持久化）
  src/composables/useAi.js  send() / regen() / cancel() / loadOld()
  src/data/mock.js       前端兜底数据
  src/utils/mockAi.js    前端离线 Mock AI 回复
```

## 演示账号

- 手机验证码：任意号码 + 验证码 `123456`（角色「学员」）
- 密码登录：任意账号 + 密码（角色「学员」）
- 微信扫码：点「模拟扫码成功」（角色「学员」）
- 切换管理员：登录后点右上角 ⇄ 按钮