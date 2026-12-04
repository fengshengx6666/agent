-- ============================================================================
-- 学研汇 · 在线学习平台 AI 助手 — 数据库建库建表脚本（MVP：SQLite）
-- ----------------------------------------------------------------------------
-- 用法：
--   sqlite3 xxy.db < script.sql
--   或 Node 24+：node:sqlite 逐条执行
-- 上线迁移 MySQL 时：本脚本为 SQLite 方言，字段语义与 MySQL 映射见
--   docs/design/db/DB_DESIGN.md §7（类型映射 / 部分索引 / 外键差异）
-- ============================================================================

-- SQLite 外键约束默认关闭，需每个连接显式开启（Node 客户端连接后也要执行）
PRAGMA foreign_keys = ON;

-- ----------------------------------------------------------------------------
-- 1. 用户表 users
--    统一账号：手机号 / 用户名 / 微信三选一注册，可同时持有多种凭证
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS users (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  username      TEXT,                          -- 账号密码登录用，可空
  nickname      TEXT    NOT NULL,              -- 昵称（展示名）
  phone         TEXT,                          -- 手机号（11 位，登录凭证）
  wechat_openid TEXT,                          -- 微信扫码登录凭证
  password_hash TEXT,                          -- MVP 演示态不校验密码；生产接密码登录时写入 bcrypt
  avatar        TEXT,                          -- 头像 URL，可空
  role          TEXT    NOT NULL DEFAULT '学员'
              CHECK (role IN ('学员', '讲师', '管理员')),  -- 角色唯一来源（RBAC，JWT payload.role）
  disabled      INTEGER NOT NULL DEFAULT 0 CHECK (disabled IN (0, 1)),  -- 1=禁用（登录时 403）
  created_at    TEXT    NOT NULL DEFAULT (datetime('now', 'localtime')),
  updated_at    TEXT    NOT NULL DEFAULT (datetime('now', 'localtime'))
);

-- 凭证唯一性（允许 NULL，多个用户可为空）→ SQLite 部分索引
CREATE UNIQUE INDEX IF NOT EXISTS idx_users_username ON users (username) WHERE username IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS idx_users_phone    ON users (phone)    WHERE phone IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS idx_users_wechat   ON users (wechat_openid) WHERE wechat_openid IS NOT NULL;

-- ----------------------------------------------------------------------------
-- 2. 课程表 courses
--    owner-scoped（PRD V2.1 Option A）：author_id 指向创建讲师；
--    NULL 表示平台课程（无主，管理员可操作）
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS courses (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  title      TEXT    NOT NULL,
  short      TEXT,                             -- 卡片短标题
  category   TEXT    NOT NULL DEFAULT '未分类',
  emoji      TEXT,
  gradient   TEXT,                             -- 前端卡片渐变样式
  description TEXT,
  progress   INTEGER NOT NULL DEFAULT 0 CHECK (progress BETWEEN 0 AND 100),  -- 演示态学习进度
  lessons    INTEGER NOT NULL DEFAULT 0,       -- 课时数
  level      TEXT    NOT NULL DEFAULT '入门' CHECK (level IN ('入门', '中级', '进阶')),
  price      INTEGER NOT NULL DEFAULT 0,       -- 单位：元（MVP；生产建议改分，见设计文档 §7.4）
  free       INTEGER NOT NULL DEFAULT 0 CHECK (free IN (0, 1)),
  author_id  INTEGER,                          -- 创建者（讲师），NULL=平台课程
  flag       TEXT    NOT NULL DEFAULT 'normal'
           CHECK (flag IN ('normal', 'published', 'offline')),  -- 上下架（聊天卡片联动）
  created_at TEXT    NOT NULL DEFAULT (datetime('now', 'localtime')),
  updated_at TEXT    NOT NULL DEFAULT (datetime('now', 'localtime')),
  CONSTRAINT fk_courses_author FOREIGN KEY (author_id) REFERENCES users (id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_courses_author ON courses (author_id);
CREATE INDEX IF NOT EXISTS idx_courses_flag   ON courses (flag);

-- ----------------------------------------------------------------------------
-- 3. 知识库表 knowledge_bases（对接 Dify）
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS knowledge_bases (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  name       TEXT    NOT NULL,
  dify_id    TEXT,                             -- Dify dataset id
  owner_id   INTEGER,                          -- owner-scoped：创建讲师；NULL=平台知识库
  doc_count  INTEGER NOT NULL DEFAULT 0,
  status     TEXT    NOT NULL DEFAULT '草稿'
           CHECK (status IN ('草稿', '同步中', '运行中', '异常')),
  created_at TEXT    NOT NULL DEFAULT (datetime('now', 'localtime')),
  updated_at TEXT    NOT NULL DEFAULT (datetime('now', 'localtime')),
  CONSTRAINT fk_kb_owner FOREIGN KEY (owner_id) REFERENCES users (id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_kb_owner ON knowledge_bases (owner_id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_kb_dify_id ON knowledge_bases (dify_id) WHERE dify_id IS NOT NULL;

-- ----------------------------------------------------------------------------
-- 4. 内容审核表 review_items
--    提交：学员/讲师/管理员均可（§3.2.3）；审核决策：仅管理员
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS review_items (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  type        TEXT NOT NULL CHECK (type IN ('课程资料', '问答帖', '知识库文档')),
  title       TEXT NOT NULL,
  content     TEXT,                            -- 正文 / 附件 URL
  submitted_by INTEGER,                        -- 提交者；NULL=匿名
  status      TEXT NOT NULL DEFAULT '待审核' CHECK (status IN ('待审核', '已通过', '已驳回')),
  reviewed_by INTEGER,                          -- 审核管理员
  reviewed_at TEXT,
  review_note TEXT,                             -- 驳回原因
  created_at  TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
  CONSTRAINT fk_review_submitted FOREIGN KEY (submitted_by) REFERENCES users (id) ON DELETE SET NULL,
  CONSTRAINT fk_review_reviewed  FOREIGN KEY (reviewed_by)  REFERENCES users (id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_review_submitter ON review_items (submitted_by);
-- 审核工作台队列：管理员按「待审核 + 提交时间」拉取（skill §Index 复合索引，列序=查询谓词序）
CREATE INDEX IF NOT EXISTS idx_review_queue ON review_items (status, created_at);

-- ----------------------------------------------------------------------------
-- 5. AI 会话表 chat_sessions
--    权限矩阵 §3.2.4：用户可删除自己的会话（软删 deleted_at）；
--    管理员可查看所有用户会话（deleted_at IS NULL 过滤）
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS chat_sessions (
  id                  INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id             INTEGER NOT NULL,
  title               TEXT    NOT NULL DEFAULT '新会话',
  dify_conversation_id TEXT,                   -- Dify 多轮对话 id（继续会话用）
  deleted_at          TEXT,                    -- 软删除时间；NULL=正常
  created_at          TEXT    NOT NULL DEFAULT (datetime('now', 'localtime')),
  updated_at          TEXT    NOT NULL DEFAULT (datetime('now', 'localtime')),
  CONSTRAINT fk_sessions_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_sessions_user   ON chat_sessions (user_id);
CREATE INDEX IF NOT EXISTS idx_sessions_active ON chat_sessions (user_id, deleted_at) WHERE deleted_at IS NULL;

-- ----------------------------------------------------------------------------
-- 6. AI 消息表 chat_messages
--    支持会话恢复（loadOld）与管理员会话审计
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS chat_messages (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  session_id INTEGER NOT NULL,
  role       TEXT NOT NULL CHECK (role IN ('user', 'assistant', 'system')),
  content    TEXT NOT NULL,                    -- assistant 消息含 ::course:N:: 占位符（原文存储）
  course_refs TEXT,                             -- JSON 数组：解析出的课程 id，加速卡片渲染
  created_at TEXT   NOT NULL DEFAULT (datetime('now', 'localtime')),
  CONSTRAINT fk_messages_session FOREIGN KEY (session_id) REFERENCES chat_sessions (id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_messages_session ON chat_messages (session_id, id);

-- ============================================================================
-- 完。初始化数据见 init_data.sql
-- ============================================================================
