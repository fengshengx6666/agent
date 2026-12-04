/** 课程 & 知识库 & 审核 & 用户 种子数据（与前端 mock 保持一致） */

export const users = [
  { id: 1, nickname: '小明', username: 'xiaoming', phone: '13800008888', role: '学员', disabled: false, createdAt: '2026-11-01' },
  { id: 2, nickname: '王老师', username: 'wanglaoshi', phone: '13900001234', role: '讲师', disabled: false, createdAt: '2026-11-15' },
  { id: 3, nickname: '运营小美', username: 'admin', phone: '13700005678', role: '管理员', disabled: false, createdAt: '2026-10-20' },
  { id: 4, nickname: '测试用户', username: 'testuser', phone: '13600000000', role: '学员', disabled: true, createdAt: '2026-11-28' }
]

export const courses = [
  { id: 1, title: 'React 18 深入实战：从组件设计到工程化', short: 'React 18 深入实战', category: '前端', emoji: '⚛️', gradient: 'linear-gradient(135deg,#667eea,#764ba2)', progress: 72, lessons: 48, level: '中级', price: 199, free: false, authorId: null },
  { id: 2, title: 'TypeScript 工程实战手册', short: 'TypeScript 工程实战', category: '前端', emoji: '📘', gradient: 'linear-gradient(135deg,#36d1dc,#5b86e5)', progress: 35, lessons: 36, level: '中级', price: 159, free: false, authorId: 2 },
  { id: 3, title: 'Python 数据分析零基础入门', short: 'Python 数据分析入门', category: '数据', emoji: '🐍', gradient: 'linear-gradient(135deg,#f6d365,#fda085)', progress: 91, lessons: 52, level: '入门', price: 0, free: true, authorId: null },
  { id: 4, title: '数据结构与算法可视化精讲', short: '数据结构与算法精讲', category: '基础', emoji: '🧮', gradient: 'linear-gradient(135deg,#84fab0,#8fd3f4)', progress: 48, lessons: 60, level: '进阶', price: 249, free: false, authorId: 2 },
  { id: 5, title: 'MySQL 实战：索引与慢查询优化', short: 'MySQL 索引优化', category: '后端', emoji: '🗄️', gradient: 'linear-gradient(135deg,#fccb90,#d57171)', progress: 12, lessons: 28, level: '中级', price: 129, free: false, authorId: null }
]

export const knowledgeBases = [
  { id: 1, name: '前端课程知识库', docCount: 128, difyId: 'kb_fe_001', ownerId: 2, updatedAt: '2026-11-30', status: '运行中' },
  { id: 2, name: '后端 & 数据库知识库', docCount: 76, difyId: 'kb_be_002', ownerId: null, updatedAt: '2026-11-25', status: '运行中' },
  { id: 3, name: '算法题库知识库', docCount: 210, difyId: 'kb_ds_003', ownerId: 2, updatedAt: '2026-11-18', status: '同步中' },
  { id: 4, name: 'AI 应用知识库', docCount: 34, difyId: 'kb_ai_004', ownerId: null, updatedAt: '2026-12-01', status: '草稿' }
]

export const reviewItems = [
  { id: 1, type: '课程资料', title: 'React 18 第 9 讲 PPT', user: '学员·小明', time: '2026-12-02 09:12', status: '待审核' },
  { id: 2, type: '问答帖', title: '关于课程退款流程的讨论', user: '学员·阿哲', time: '2026-12-02 08:47', status: '待审核' },
  { id: 3, type: '知识库文档', title: 'MySQL 慢查询优化.pdf', user: '讲师·王老师', time: '2026-12-01 17:20', status: '已通过', submittedBy: 2, reviewedBy: 3, reviewedAt: '2026-12-01 18:00' },
  { id: 4, type: '问答帖', title: '某竞品引流广告', user: '用户·匿名', time: '2026-12-01 11:03', status: '已驳回', submittedBy: null, reviewedBy: 3, reviewedAt: '2026-12-01 12:00', reviewNote: '含引流外链，违反社区规范' }
]
