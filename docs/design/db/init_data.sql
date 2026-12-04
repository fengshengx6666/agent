-- ============================================================================
-- 学研汇 · 初始化数据脚本（MVP 演示态）
-- 依赖：先执行 script.sql 建表
-- 用法：sqlite3 xxy.db < init_data.sql
-- 说明：
--   * 幂等性：全部使用 INSERT OR REPLACE，可重复执行（用于重置演示数据）
--   * 数据与 backend/src/data/seeds.js 保持一致，并为 owner-scoped（PRD V2.1
--     Option A）补齐 author_id / owner_id，便于直接演示「讲师我的课程/知识库」
--   * 演示账号：admin=管理员 / wanglaoshi=讲师 / xiaoming=学员 / testuser=禁用
-- ============================================================================
PRAGMA foreign_keys = ON;

-- ----------------------------------------------------------------------------
-- 用户（RBAC 四种角色/状态样例）
-- 密码演示态：密码任意即可登录（后端未启用 password_hash 校验）
-- ----------------------------------------------------------------------------
INSERT OR REPLACE INTO users (id, username, nickname, phone, wechat_openid, avatar, role, disabled, created_at, updated_at) VALUES
  (1, 'xiaoming',   '小明',     '13800008888', NULL, NULL, '学员',   0, '2026-11-01 09:00:00', '2026-11-01 09:00:00'),
  (2, 'wanglaoshi', '王老师',   '13900001234', NULL, NULL, '讲师',   0, '2026-11-15 14:30:00', '2026-11-15 14:30:00'),
  (3, 'admin',      '运营小美', '13700005678', NULL, NULL, '管理员', 0, '2026-10-20 10:00:00', '2026-11-30 18:20:00'),
  (4, 'testuser',   '测试用户', '13600000000', NULL, NULL, '学员',   1, '2026-11-28 16:45:00', '2026-12-02 09:10:00'),
  (5, NULL,         '微信用户', NULL,          'demo-openid', NULL, '学员', 0, '2026-12-01 08:12:00', '2026-12-01 08:12:00');

-- ----------------------------------------------------------------------------
-- 课程
--   author_id = 2 的课程属「讲师王老师」（owner-scoped 演示）；
--   author_id = NULL 为平台课程（管理员可操作）。
-- ----------------------------------------------------------------------------
INSERT OR REPLACE INTO courses (id, title, short, category, emoji, gradient, description, progress, lessons, level, price, free, author_id, flag, created_at, updated_at) VALUES
  (1, 'React 18 深入实战：从组件设计到工程化', 'React 18 深入实战', '前端', '⚛️', 'linear-gradient(135deg,#667eea,#764ba2)', NULL, 72, 48, '中级', 199, 0, NULL, 'normal',   '2026-10-05 10:00:00', '2026-11-30 09:00:00'),
  (2, 'TypeScript 工程实战手册',              'TypeScript 工程实战', '前端', '📘', 'linear-gradient(135deg,#36d1dc,#5b86e5)', NULL, 35, 36, '中级', 159, 0, 2,    'published','2026-10-12 10:00:00', '2026-12-01 11:00:00'),
  (3, 'Python 数据分析零基础入门',            'Python 数据分析入门', '数据', '🐍', 'linear-gradient(135deg,#f6d365,#fda085)', NULL, 91, 52, '入门', 0,   1, NULL, 'normal',   '2026-10-20 10:00:00', '2026-11-28 14:00:00'),
  (4, '数据结构与算法可视化精讲',             '数据结构与算法精讲',  '基础', '🧮', 'linear-gradient(135deg,#84fab0,#8fd3f4)', NULL, 48, 60, '进阶', 249, 0, 2,    'normal',   '2026-11-01 10:00:00', '2026-11-20 16:00:00'),
  (5, 'MySQL 实战：索引与慢查询优化',         'MySQL 索引优化',      '后端', '🗄️', 'linear-gradient(135deg,#fccb90,#d57171)', NULL, 12, 28, '中级', 129, 0, NULL, 'offline',  '2026-11-10 10:00:00', '2026-12-02 08:00:00');

-- ----------------------------------------------------------------------------
-- 知识库（owner-scoped）
--   owner_id = 2 属「讲师王老师」；owner_id = NULL 为平台知识库。
-- ----------------------------------------------------------------------------
INSERT OR REPLACE INTO knowledge_bases (id, name, dify_id, owner_id, doc_count, status, created_at, updated_at) VALUES
  (1, '前端课程知识库',      'kb_fe_001', 2,     128, '运行中', '2026-09-01 09:00:00', '2026-11-30 09:00:00'),
  (2, '后端 & 数据库知识库', 'kb_be_002', NULL,  76,  '运行中', '2026-09-15 09:00:00', '2026-11-25 09:00:00'),
  (3, '算法题库知识库',      'kb_ds_003', 2,     210, '同步中', '2026-10-01 09:00:00', '2026-12-01 09:00:00'),
  (4, 'AI 应用知识库',       'kb_ai_004', NULL,  34,  '草稿',   '2026-11-20 09:00:00', '2026-12-01 12:00:00');

-- ----------------------------------------------------------------------------
-- 内容审核
-- ----------------------------------------------------------------------------
INSERT OR REPLACE INTO review_items (id, type, title, content, submitted_by, status, reviewed_by, reviewed_at, review_note, created_at) VALUES
  (1, '课程资料',   'React 18 第 9 讲 PPT',            NULL, 1, '待审核', NULL,    NULL,               NULL, '2026-12-02 09:12:00'),
  (2, '问答帖',     '关于课程退款流程的讨论',          NULL, 1, '待审核', NULL,    NULL,               NULL, '2026-12-02 08:47:00'),
  (3, '知识库文档', 'MySQL 慢查询优化.pdf',            NULL, 2, '已通过', 3,      '2026-12-01 18:00:00', NULL, '2026-12-01 17:20:00'),
  (4, '问答帖',     '某竞品引流广告',                  NULL, NULL,'已驳回', 3,     '2026-12-01 12:00:00', '含引流外链，违反社区规范', '2026-12-01 11:03:00');

-- ----------------------------------------------------------------------------
-- AI 会话 + 消息（演示 loadOld 会话恢复；assistant 消息含课程占位符）
-- ----------------------------------------------------------------------------
INSERT OR REPLACE INTO chat_sessions (id, user_id, title, dify_conversation_id, deleted_at, created_at, updated_at) VALUES
  (1, 1, 'React 学习路线咨询', 'dify_conv_0001', NULL, '2026-12-02 09:15:00', '2026-12-02 09:20:00');

INSERT OR REPLACE INTO chat_messages (id, session_id, role, content, course_refs, created_at) VALUES
  (1, 1, 'user',      '怎么学 React 18 比较好？从哪入手？', NULL,                              '2026-12-02 09:15:30'),
  (2, 1, 'assistant', '建议按组件设计 → 状态管理 → 工程化 的顺序推进。推荐课程 ::course:1::，配合 ::course:2:: 补 TypeScript。', '[1,2]', '2026-12-02 09:16:00'),
  (3, 1, 'user',      '那我需要学完 TypeScript 再看 React 吗？', NULL,                        '2026-12-02 09:18:10'),
  (4, 1, 'assistant', '不必完全学完，掌握类型基础即可。可并行推进 ::course:1::。',           '[1]',    '2026-12-02 09:18:40');

-- ============================================================================
-- 数据校验（可选，手动执行）
-- SELECT role, COUNT(*) FROM users GROUP BY role;
-- SELECT author_id, COUNT(*) FROM courses GROUP BY author_id;
-- SELECT owner_id,  COUNT(*) FROM knowledge_bases GROUP BY owner_id;
-- ============================================================================
