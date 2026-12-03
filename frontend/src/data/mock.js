/* 模拟数据：课程、热门问题、联想池、下拉历史会话 */

export const courses = [
  {
    id: 1,
    title: 'React 18 深入实战：从组件设计到工程化',
    short: 'React 18 深入实战',
    category: '前端',
    emoji: '⚛️',
    gradient: 'linear-gradient(135deg,#667eea,#764ba2)',
    progress: 72,
    lessons: 48,
    level: '中级',
    price: 199,
    free: false
  },
  {
    id: 2,
    title: 'TypeScript 工程实战手册',
    short: 'TypeScript 工程实战',
    category: '前端',
    emoji: '📘',
    gradient: 'linear-gradient(135deg,#36d1dc,#5b86e5)',
    progress: 35,
    lessons: 36,
    level: '中级',
    price: 159,
    free: false
  },
  {
    id: 3,
    title: 'Python 数据分析零基础入门',
    short: 'Python 数据分析入门',
    category: '数据',
    emoji: '🐍',
    gradient: 'linear-gradient(135deg,#f6d365,#fda085)',
    progress: 91,
    lessons: 52,
    level: '入门',
    price: 0,
    free: true
  },
  {
    id: 4,
    title: '数据结构与算法可视化精讲',
    short: '数据结构与算法精讲',
    category: '基础',
    emoji: '🧮',
    gradient: 'linear-gradient(135deg,#84fab0,#8fd3f4)',
    progress: 48,
    lessons: 60,
    level: '进阶',
    price: 249,
    free: false
  },
  {
    id: 5,
    title: 'MySQL 实战：索引与慢查询优化',
    short: 'MySQL 索引优化',
    category: '后端',
    emoji: '🗄️',
    gradient: 'linear-gradient(135deg,#fccb90,#d57171)',
    progress: 12,
    lessons: 28,
    level: '中级',
    price: 129,
    free: false
  }
]

export const hotQuestions = [
  '学 React 应该从哪门课程入手？',
  '前端转后端的学习路径是什么？',
  '算法面试怎么准备？',
  'Python 数据分析适合零基础吗？',
  'TypeScript 需要学多久？',
  'React 性能优化有哪些常见技巧？'
]

export const suggestPool = [
  '学 React 应该从哪门课程入手？',
  '前端转后端的学习路径是什么？',
  '算法面试怎么准备？',
  'Python 数据分析适合零基础吗？',
  'TypeScript 需要学多久？',
  'React 性能优化有哪些常见技巧？',
  'MySQL 索引优化',
  'React 18 深入实战',
  '数据结构与算法可视化精讲',
  'MySQL 实战：索引与慢查询优化',
  'Python 数据分析零基础入门',
  'TypeScript 工程实战手册',
  '30 岁转行学编程还来得及吗？',
  'RAG 检索增强生成是什么？'
]

/* 下拉“加载更多”的历史会话（旧数据） */
export const oldSessions = [
  {
    id: 'old-1',
    title: 'Vue 3 组合式 API 用法',
    createdAt: '2026-11-28',
    messages: [
      { role: 'user', content: 'Vue 3 的组合式 API 和选项式 API 有什么区别？' },
      {
        role: 'assistant',
        content:
          '## 核心区别\n- **组合式 API（Composition）**：以函数 `setup` / `<script setup>` 组织逻辑，按功能聚合代码\n- **选项式 API（Options）**：以 `data` / `methods` / `computed` 等选项划分代码\n\n> 官方推荐新项目使用 `<script setup>` 语法糖，逻辑复用能力更强。',
        feedback: 'up'
      },
      { role: 'user', content: '那组合式 API 里 ref 和 reactive 怎么选？' },
      {
        role: 'assistant',
        content:
          "简短结论：\n- 对象/集合类状态用 `reactive`\n- 单值、可能需要重新赋值的用 `ref`\n\n```js\nconst count = ref(0)\nconst form = reactive({ name: '', age: 0 })\n```"
      }
    ]
  },
  {
    id: 'old-2',
    title: 'Docker 入门',
    createdAt: '2026-11-20',
    messages: [
      { role: 'user', content: 'Docker 和虚拟机有什么区别？' },
      {
        role: 'assistant',
        content:
          '## Docker vs 虚拟机\n| 维度 | Docker 容器 | 虚拟机 |\n| --- | --- | --- |\n| 隔离层级 | 进程级 | 硬件级 |\n| 启动速度 | 秒级 | 分钟级 |\n| 资源占用 | 小 | 大 |\n\n容器共享宿主内核，因此更轻量；虚拟机模拟完整操作系统。'
      }
    ]
  },
  {
    id: 'old-3',
    title: 'HTTP 缓存策略',
    createdAt: '2026-11-12',
    messages: [
      { role: 'user', content: '强缓存和协商缓存有什么区别？' },
      {
        role: 'assistant',
        content:
          '- **强缓存**：`Cache-Control` / `Expires`，命中后直接读本地\n- **协商缓存**：`ETag` / `Last-Modified`，需回源比对\n\n一般静态资源走强缓存 + 文件 hash 命名。'
      }
    ]
  }
]
