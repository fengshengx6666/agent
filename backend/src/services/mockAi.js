/**
 * Mock AI 回复生成（本地兜底）。
 * 接真实 Dify 后，由 difyService.js 负责；这里根据问题关键词返回带课程占位符的富文本。
 */
const COURSE_IDS = {
  react: 1,
  ts: 2,
  python: 3,
  algo: 4,
  mysql: 5
}

export function buildMockReply(question) {
  const q = question.toLowerCase()
  let body = ''
  const courses = []
  const links = []

  if (q.includes('react')) {
    courses.push(1)
    links.push('https://react.dev/')
    body =
      '学 React 最有效的路径是「概念 → 组件实战 → 工程化」：\n- 先理解组件化思维，再用 `useState` / `useEffect` 写一个小 Todo\n- 然后学路由、请求封装，最后做完整项目\n\n推荐课程：'
  } else if (q.includes('算法') || q.includes('面试')) {
    courses.push(4)
    links.push('https://leetcode.cn/')
    body =
      '算法准备建议**按题型分类**而不是按题目编号刷：\n1. 数组 / 双指针（第 1 周）\n2. 链表 / 树 / 递归（第 2 周）\n3. 动态规划 / 图（第 3 周）\n\n推荐课程：'
  } else if (q.includes('python') || q.includes('数据分析')) {
    courses.push(3)
    body =
      'Python 数据分析对零基础友好，但建议先补一点：\n- Python 基础语法（变量、循环、函数）\n- `pandas` 的常用 API：`read_csv`、`groupby`、`merge`\n\n推荐课程：'
  } else if (q.includes('mysql') || q.includes('索引') || q.includes('慢查询')) {
    courses.push(5)
    body =
      'MySQL 索引优化的核心要点：\n1. 优先使用**最左前缀**匹配，避免函数作用于索引列\n2. 用 `EXPLAIN` 看执行计划，关注 `type` 与 `rows`\n3. 大表分页改用**游标分页**：`WHERE id > last_id LIMIT 20`\n\n推荐课程：'
  } else if (q.includes('ts') || q.includes('typescript') || q.includes('类型')) {
    courses.push(2)
    links.push('https://www.typescriptlang.org/')
    body =
      'TypeScript 学习曲线不陡，重点是**类型体操不必一开始就学**：\n- 先掌握 `interface` / `type` / 泛型 / 工具类型\n- 再理解 `extends`、条件类型等高级用法\n\n推荐课程：'
  } else if (q.includes('转行') || q.includes('来得及') || q.includes('零基础')) {
    body =
      '来得及。建议给自己定一个**3 个月的小目标**：\n- 第 1 个月：语言基础 + 一个小 Demo\n- 第 2 个月：框架 + 完整项目（写进简历）\n- 第 3 个月：刷面试高频题 + 模拟面试\n\n关键是**每天固定 2~3 小时**，比周末突击更有效。'
  } else if (q.includes('rag') || q.includes('检索增强')) {
    body =
      'RAG（Retrieval-Augmented Generation，检索增强生成）是让大模型**先检索知识、再回答**的架构：\n1. 文档切块 + 向量化存入向量库\n2. 用户提问时召回 Top-K 相关片段\n3. 把片段拼进 Prompt 让模型基于材料作答\n\n这也是本平台知识库对接 [Dify](https://dify.ai/) 的底层思路。'
  } else if (q.includes('购买') || q.includes('优惠') || q.includes('多少钱')) {
    courses.push(1, 4)
    body = '为你精选两门口碑课程，报名前 48 小时内下单可享 8 折优惠：'
  } else {
    const clean = question.replace(/[<>]/g, '')
    body =
      `收到你的问题：**「${clean}」**\n我可以从这几个角度帮你：\n- 给出分阶段的学习路线\n- 推荐平台内相关课程\n- 整理高频考点 / 易错点\n\n你更想先看哪一部分？（这是演示回答：接入 Dify 知识库后，将由模型基于你上传的资料生成答案。）`
  }

  if (courses.length) body += '\n\n' + courses.map((c) => `::course:${c}::`).join(' ')
  if (links.length) body += '\n\n延伸阅读：' + links.map((l) => `[${l}](${l})`).join(' ')
  return body
}
