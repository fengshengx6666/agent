# 学研汇 · 数据库设计文档（MVP：SQLite）

> **版本**：V1.1
> **日期**：2026-12-04
> **依据**：`docs/prd/PROJECT_PRD_V2.md`（RBAC 权限体系 + V2.1 讲师 owner-scoped）、`docs/design/plans/`（auth-jwt / api-enforce / route-guard 三份计划）、`database-design` skill（schema 规范 / 索引模式 / 迁移模板，MoizIbnYousaf/ai-agent-skills v4.1.0）
> **产物**：`script.sql`（建库建表）+ `init_data.sql`（初始化数据），均已用 `node:sqlite` 实跑验证
> **目标数据库**：MVP 用 **SQLite**；上线切 **MySQL**（映射见 §7）

---

## 1. 设计目标与范围

| 目标 | 说明 |
|---|---|
| 支撑 RBAC | 用户角色（学员/讲师/管理员）唯一来源落库，JWT payload 直接携带 `role` |
| 落地 owner-scoped | 课程 `author_id`、知识库 `owner_id` 外键，支撑 PRD V2.1 Option A |
| 会话持久化 | AI 对话从 localStorage 迁到服务端（`chat_sessions`/`chat_messages`），支持会话恢复与管理员审计 |
| 演示可重置 | `init_data.sql` 幂等（`INSERT OR REPLACE`），可随时重置为一致演示态 |
| 可迁移 | 类型/约束选 MySQL 兼容的子集，迁移成本低 |

**范围内**：用户、课程、知识库、内容审核、AI 会话与消息、用户管理。
**范围外**（后续扩展，表结构预留但不建）：学习记录明细、问答社区、订单支付、Dify 文档明细。

---

## 2. ER 图

```
                ┌──────────────┐
                │     users    │
                └──────┬───────┘
   ┌─────────┬──────────┼───────────┬──────────────┐
   │ role    │ disabled │            │              │
   ▼         ▼          ▼             ▼              ▼
┌──────────┐ ┌──────────────┐  ┌───────────────────┐ ┌─────────────────┐
│  用户管理 │ │    courses   │  │ knowledge_bases   │ │   chat_sessions │
│ (role/    │  │  author_id  │  │     owner_id      │ │  user_id (FK)   │
│ disabled) │  └──────┬───────┘  └─────────┬─────────┘ └────────┬────────┘
└──────────┘         │  NULL=平台          │ NULL=平台          │ 1
                     │                    │                    ▼
                     ▼                    ▼             ┌─────────────────┐
                owner-scoped          owner-scoped      │  chat_messages   │
                编辑/同步校验         编辑/同步校验       │  session_id (FK) │
                                                          └─────────────────┘
                                          ┌─────────────────┐
                                          │  review_items   │
                                          │ submitted_by(FK)│── 提交：任意角色
                                          │ reviewed_by (FK)│── 决策：仅管理员
                                          └─────────────────┘
```

**关系要点**：
- `users` 为中心，`courses.author_id` / `knowledge_bases.owner_id` / `chat_sessions.user_id` / `review_items.submitted_by` / `review_items.reviewed_by` 均外键指向 `users`。
- `chat_messages` 挂在 `chat_sessions` 下（1:N）。
- `author_id` / `owner_id` **允许 NULL**：NULL 表示"平台资源"（无主），管理员可操作；讲师只能操作 `author_id = 自己` 的（见 §4 权限映射）。

---

## 3. 表结构

### 3.1 users（用户）

| 字段 | 类型 | 约束 | 说明 |
|---|---|---|---|
| id | INTEGER | PK AUTOINCREMENT | 用户唯一 id（JWT `sub`） |
| username | TEXT | 可空 + 部分唯一索引 | 账号密码登录凭证 |
| nickname | TEXT | NOT NULL | 展示名 |
| phone | TEXT | 可空 + 部分唯一索引 | 手机号登录凭证 |
| wechat_openid | TEXT | 可空 + 部分唯一索引 | 微信扫码登录凭证 |
| password_hash | TEXT | 可空 | MVP 演示态不校验；生产接密码登录时写 bcrypt |
| avatar | TEXT | 可空 | 头像 URL |
| role | TEXT | NOT NULL, `CHECK IN('学员','讲师','管理员')`, 默认'学员' | 角色，RBAC 唯一来源 |
| disabled | INTEGER | `CHECK IN(0,1)`, 默认 0 | 1=禁用，登录时 403 |
| created_at / updated_at | TEXT | NOT NULL, 默认 now | 时间戳（`localtime` 格式） |

**索引**：`idx_users_username / _phone / _wechat`（部分索引，仅 `IS NOT NULL` 唯一）。

**设计取舍**：三种登录凭证拆成三列 + 部分唯一索引（而非独立 credentials 表）。MVP 一个用户常只持一种凭证，拆表属过度设计；上线若需"一用户多凭证"可平滑迁移到 credentials 表（见 §7.5）。

### 3.2 courses（课程）

| 字段 | 类型 | 约束 | 说明 |
|---|---|---|---|
| id | INTEGER | PK | |
| title | TEXT | NOT NULL | |
| short | TEXT | 可空 | 卡片短标题 |
| category | TEXT | NOT NULL, 默认'未分类' | |
| emoji / gradient | TEXT | 可空 | 前端卡片样式 |
| description | TEXT | 可空 | |
| progress | INTEGER | `CHECK 0..100`, 默认 0 | 演示态学习进度 |
| lessons | INTEGER | NOT NULL, 默认 0 | 课时数 |
| level | TEXT | `CHECK IN('入门','中级','进阶')`, 默认'入门' | |
| price | INTEGER | NOT NULL, 默认 0 | 单位：元（见 §7.4） |
| free | INTEGER | `CHECK IN(0,1)`, 默认 0 | |
| **author_id** | INTEGER | FK → users, ON DELETE SET NULL, 可空 | **owner-scoped 创建者；NULL=平台课程** |
| flag | TEXT | `CHECK IN('normal','published','offline')`, 默认'normal' | 上下架（聊天卡片联动） |
| created_at / updated_at | TEXT | NOT NULL | |

**索引**：`idx_courses_author`（owner 查询）、`idx_courses_flag`（上下架筛选）。

### 3.3 knowledge_bases（知识库）

| 字段 | 类型 | 约束 | 说明 |
|---|---|---|---|
| id | INTEGER | PK | |
| name | TEXT | NOT NULL | |
| dify_id | TEXT | 可空 + 部分唯一索引 | Dify dataset id |
| **owner_id** | INTEGER | FK → users, ON DELETE SET NULL, 可空 | **owner-scoped 创建者；NULL=平台知识库** |
| doc_count | INTEGER | NOT NULL, 默认 0 | |
| status | TEXT | `CHECK IN('草稿','同步中','运行中','异常')`, 默认'草稿' | |
| created_at / updated_at | TEXT | NOT NULL | |

**索引**：`idx_kb_owner`、`idx_kb_dify_id`（部分唯一）。

### 3.4 review_items（内容审核）

| 字段 | 类型 | 约束 | 说明 |
|---|---|---|---|
| id | INTEGER | PK | |
| type | TEXT | `CHECK IN('课程资料','问答帖','知识库文档')` | 内容类型 |
| title | TEXT | NOT NULL | |
| content | TEXT | 可空 | 正文 / 附件 URL |
| submitted_by | INTEGER | FK → users, ON DELETE SET NULL, 可空 | 提交者；NULL=匿名 |
| status | TEXT | `CHECK IN('待审核','已通过','已驳回')`, 默认'待审核' | |
| reviewed_by | INTEGER | FK → users, ON DELETE SET NULL, 可空 | 审核管理员 |
| reviewed_at | TEXT | 可空 | 决策时间 |
| review_note | TEXT | 可空 | 驳回原因 |
| created_at | TEXT | NOT NULL | |

**索引**：`idx_review_queue(status, created_at)`（审核工作台队列，左前缀覆盖单列 status 查询，故不再单独建 status 索引）、`idx_review_submitter`。

**权限映射**：`submitted_by` 任意角色可写（§3.2.3"提交待审核内容"全 ✅）；`reviewed_by` 仅管理员写（决策接口 `requireRole('管理员')`）。

### 3.5 chat_sessions（AI 会话）

| 字段 | 类型 | 约束 | 说明 |
|---|---|---|---|
| id | INTEGER | PK | |
| user_id | INTEGER | NOT NULL, FK → users ON DELETE CASCADE | 会话归属用户 |
| title | TEXT | NOT NULL, 默认'新会话' | |
| dify_conversation_id | TEXT | 可空 | Dify 多轮对话 id（继续会话） |
| deleted_at | TEXT | 可空 | 软删除；NULL=正常 |
| created_at / updated_at | TEXT | NOT NULL | |

**索引**：`idx_sessions_user`；`idx_sessions_active`（部分索引 `WHERE deleted_at IS NULL`，加速"活跃会话列表"）。

### 3.6 chat_messages（AI 消息）

| 字段 | 类型 | 约束 | 说明 |
|---|---|---|---|
| id | INTEGER | PK | |
| session_id | INTEGER | NOT NULL, FK → sessions ON DELETE CASCADE | 所属会话 |
| role | TEXT | `CHECK IN('user','assistant','system')` | |
| content | TEXT | NOT NULL | assistant 消息原文含 `::course:N::` 占位符 |
| course_refs | TEXT | 可空 | JSON 数组，解析出的课程 id（加速卡片渲染，避免前端再切分） |
| created_at | TEXT | NOT NULL | |

**索引**：`idx_messages_session`（`session_id, id`，按会话按序取消息）。

---

## 4. 权限模型 → 落库映射（RBAC / owner-scoped）

| PRD 资源操作 | 后端接口 | 数据库落点 |
|---|---|---|
| 角色分配 / 禁用（仅管理员） | `POST /users/:id/role`、`/users/:id/disable` | 写 `users.role` / `users.disabled` |
| 讲师创建课程（仅自己） | `POST /courses` | 写入 `author_id = req.user.id`（服务端取值，拒客户端传值） |
| 讲师编辑/同步仅自己的 | `POST /courses/:id`、`/kb/:id/sync` | 校验 `author_id / owner_id = req.user.id`；**管理员绕过** |
| 上下架 / 内容审核（仅管理员） | `POST /courses/:id/flag`、`/review/:id/decision` | 改 `courses.flag` / `review_items.status`（无 owner 校验，纯角色门控） |
| 查看活跃会话（管理员） | 后续 | `WHERE deleted_at IS NULL`，跨用户 |

**NULL owner 语义**：`author_id`/`owner_id` 为 NULL 的资源是"平台资源"，只有**管理员**可操作；讲师只能操作 `owner_id = 自己` 的。这与 PRD V2.1"历史数据无主，管理员可接管"一致。

---

## 5. 初始化数据（`init_data.sql`）

| 表 | 行数 | 要点 |
|---|---|---|
| users | 5 | 4 种子用户 + 1 微信用户；覆盖 学员/讲师/管理员/禁用 四种状态；`testuser` disabled=1 |
| courses | 5 | 2 条 `author_id=2`（王老师的，owner-scoped 演示）、3 条 NULL（平台）；flag 覆盖 normal/published/offline |
| knowledge_bases | 4 | 2 条 `owner_id=2`、2 条 NULL；status 覆盖 运行中/同步中/草稿 |
| review_items | 4 | 待审核×2、已通过×1、已驳回×1；含 reviewed_by/review_note |
| chat_sessions | 1 | 小明 1 个会话，关联 Dify conversation id |
| chat_messages | 4 | 演示 `::course:N::` 占位符 + `course_refs` JSON |

**幂等**：全部 `INSERT OR REPLACE`，可重复执行重置演示态（已验证：连跑两遍无冲突）。

**演示账号**（任意密码）：`admin`→管理员、`wanglaoshi`→讲师、`xiaoming`→学员、`testuser`→禁用（登录 403）。

---

## 6. 索引与查询策略

### 6.1 索引模式（对照 database-design skill）

| 模式 | 本库应用 |
|---|---|
| B-tree 等值/范围 | 默认；全部索引均为 B-tree（MVP 无 JSONB/数组列，不用 GIN） |
| 复合索引（列序=谓词序） | `idx_review_queue(status, created_at)` — 审核工作台"待审核队列"按状态过滤 + 时间排序；`idx_sessions_user(user_id, deleted_at)`、`idx_messages_session(session_id, id)` |
| 部分索引 | `idx_sessions_active ... WHERE deleted_at IS NULL`（活跃会话）；凭证列三个部分唯一索引 |
| 覆盖索引 | MVP 不加（`INCLUDE` 语法 MySQL/SQLite 支持不一致，上线按 EXPLAIN 结果补） |

### 6.2 常用查询范式（上线 MySQL 时对照）

```sql
-- 讲师"我的课程"（owner-scoped）：等值命中 idx_courses_author
SELECT * FROM courses WHERE author_id = :userId;

-- 审核队列（部分索引 + 复合索引）：
SELECT * FROM review_items WHERE status = '待审核' ORDER BY created_at ASC;

-- 会话历史：keyset 分页替代 OFFSET（skill §Query Optimization）
SELECT * FROM chat_messages WHERE session_id = :sid AND id > :lastId ORDER BY id ASC LIMIT 50;

-- 管理员查某用户活跃会话
SELECT s.* FROM chat_sessions s
WHERE s.user_id = :uid AND s.deleted_at IS NULL
ORDER BY s.updated_at DESC;   -- 走 idx_sessions_active
```

### 6.3 级联与删除策略

- `user → sessions → messages` 用 `ON DELETE CASCADE`（删用户即清空其会话/消息）；`user → courses/kb/review` 用 `ON DELETE SET NULL`（保留平台内容，owner 置空转平台资源）。已实测验证。
- 会话用软删除（`deleted_at`，skill §Best Practices"重要数据用软删"）；`chat_messages` 随会话 CASCADE 物理删除（消息无独立保留价值，MVP 不归档）。

### 6.4 迁移操作规范（上线时执行）

按 skill §Migration Patterns：

1. 全部结构变更包在事务里（SQLite 天然单写者，`BEGIN; ... COMMIT;`）；
2. 加列走零停机四步（加可空列 → 双写 → 回填 → 切读 → 删旧列）；
3. 上线 MySQL 前，在**生产量级数据副本**上跑 `EXPLAIN ANALYZE` 验证 §6.2 各查询走目标索引（skill §Query Optimization 必看指标：Seq Scan vs Index Scan、Actual vs Estimated rows）；
4. 本库迁移只有 2 处"业务演进列"候选：`courses.emoji/gradient`（若卡片样式外置到 CDN，走 §7.5 同路径）与 `chat_messages.course_refs`（改为 JSON 列后加生成列索引）。

---

## 7. SQLite → MySQL 上线迁移

### 7.1 类型映射

| SQLite | MySQL 8 | 备注 |
|---|---|---|
| INTEGER PK AUTOINCREMENT | `BIGINT UNSIGNED AUTO_INCREMENT` | 主键用 BIGINT |
| TEXT（短） | `VARCHAR(n)` | 按字段上限定长 |
| TEXT（长） | `TEXT` / `MEDIUMTEXT` | `chat_messages.content` 用 MEDIUMTEXT |
| INTEGER CHECK IN(0,1) | `TINYINT(1)` | 布尔 |
| TEXT 时间戳 | `DATETIME` | 见 §7.2 |

### 7.2 时间戳
SQLite 用 `TEXT DEFAULT (datetime('now','localtime'))`；MySQL 直接改 `DATETIME DEFAULT CURRENT_TIMESTAMP`（updated_at 加 `ON UPDATE CURRENT_TIMESTAMP`）。**迁移时全库数据需按 +08:00 时区校正一次。**

### 7.3 外键
SQLite 默认关外键、靠 `PRAGMA foreign_keys=ON` 逐连接开；MySQL 天然强制（InnoDB）。脚本里的 `CONSTRAINT fk_*` 在 MySQL 下直接生效，无需改动。

### 7.4 金额
MVP `price` 用"元"整数；**MySQL 上线建议改 `DECIMAL(10,2)` 或存"分"**，避免浮点/精度问题。字段名不变，仅类型与业务换算调整。

### 7.5 凭证扩展
若上线需"一用户多凭证"，把 `users.username/phone/wechat_openid` 抽到 `credentials(user_id, type, value, unique)` 表；用户主表只留 `nickname/role/disabled`。当前设计已把三凭证并列，迁移路径清晰。

---

## 8. 自审记录

| # | 检查项 | 结果 |
|---|---|---|
| 1 | 两脚本 `node:sqlite` 实跑通过 | ✅ 建表 + 灌数 + 幂等重跑无冲突 |
| 2 | owner-scoped 落到 author_id/owner_id | ✅ 课程/知识库 FK + 部分数据 author_id=2 |
| 3 | RBAC 角色/禁用落库 | ✅ users.role CHECK + disabled |
| 4 | 约束有效性（FK/CHECK/UNIQUE） | ✅ 9 项约束实测：非法值/孤儿外键/重复凭证均被拒，NULL 允许 |
| 5 | 级联删除行为 | ✅ 删 user1 → sessions/messages 清空，review 保留并置 NULL |
| 6 | 与 plans 三方一致 | ✅ auth-jwt(users)、api-enforce(author/owner/review)、会话持久化对齐 PRD V2 |
| 7 | MySQL 可迁移性 | ✅ §7 给出类型/时间/外键/金额/凭证映射 |
| 8 | database-design skill 对照 | ✅ 索引模式（复合列序=谓词序、部分索引、软删）、EXPLAIN 验证、迁移事务/零停机规范落入 §6；`idx_review_status` 被 `idx_review_queue` 左前缀覆盖故移除，脚本复跑通过 |

> **遗留决策（需确认）**：① 是否现在就建"问答社区"相关表（当前范围外）；② 金额是否现在就改"分"存储。请在审核时一并明确。

---

> ⚠️ **本文档为数据库设计产物，请审核 `script.sql` / `init_data.sql` 与本文档后反馈。审核通过后方可接入后端 `services/state.js` 的 SQL 化改造。**
