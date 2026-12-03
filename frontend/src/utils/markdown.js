import { marked } from 'marked'
import DOMPurify from 'dompurify'

marked.setOptions({
  breaks: true,
  gfm: true
})

/**
 * Markdown → 安全 HTML。
 * AI 回复中的课程占位符 `::course:1::` 先抽出，渲染后替换为 <CourseCard>。
 * 返回 { html, courseTokens }，模板中用 v-html 展示 html。
 */
export function markdownToHtml(content) {
  const tokens = []
  let text = String(content ?? '').replace(/::course:(\d+)::/g, (_, id) => {
    tokens.push({ id: Number(id) })
    return `\u0001K${tokens.length - 1}\u0001`
  })
  const raw = marked.parse(text)
  let html = DOMPurify.sanitize(raw, {
    ADD_ATTR: ['target'],
    FORBID: ['style']
  })
  // 外链新开页
  html = html.replace(/(<a[^>]*href="https?:[^"]*")([^>]*>)/g, '$1 target="_blank" rel="noopener noreferrer"$2')
  html = html.replace(/\u0001K(\d+)\u0001/g, (_, i) => `data-course-card="${i}"`)
  return { html, tokens }
}

/** 复制用：去掉课程占位符与代码块围栏 */
export function contentToPlain(content) {
  return String(content ?? '')
    .replace(/::course:\d+::/g, '')
    .replace(/```/g, '')
    .trim()
}
