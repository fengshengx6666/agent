import { Router } from 'express'
import { state } from '../services/state.js'
import { optionalAuth, requireAuth, requireRole } from '../middleware/auth.js'

const router = Router()

// GET /api/courses  课程列表（含上下架状态，聊天卡片同步用）
router.get('/', optionalAuth, (req, res) => {
  let courses = state.courses
  if (req.user?.role === '讲师') {
    courses = courses.filter((c) => c.authorId === req.user.id || !c.authorId)
  }
  res.json({
    ok: true,
    courses: courses.map((c) => ({ ...c, flag: state.courseFlags[c.id] || 'normal' }))
  })
})

// POST /api/courses  创建课程（讲师 owner-scoped：自动写入 authorId）
router.post('/', requireAuth, requireRole('讲师', '管理员'), (req, res) => {
  const { title, category = '未分类' } = req.body || {}
  if (!String(title || '').trim()) {
    return res.status(400).json({ ok: false, message: '课程名称不能为空' })
  }
  const c = {
    id: ++state.courseSeq,
    title: String(title).trim(),
    short: String(title).trim().slice(0, 12),
    category,
    emoji: '📗',
    gradient: 'linear-gradient(135deg,#a1c4fd,#c2e9fb)',
    progress: 0,
    lessons: 0,
    level: '入门',
    price: 0,
    free: true,
    authorId: req.user.role === '讲师' ? req.user.id : null
  }
  state.courses.push(c)
  res.json({ ok: true, course: { ...c, flag: 'normal' } })
})

// POST /api/courses/:id  编辑课程（讲师仅限自己的，管理员不限）
router.post('/:id', requireAuth, requireRole('讲师', '管理员'), (req, res) => {
  const c = state.courses.find((x) => x.id === Number(req.params.id))
  if (!c) return res.status(404).json({ ok: false, message: '课程不存在' })
  if (req.user.role === '讲师' && c.authorId !== req.user.id) {
    return res.status(403).json({ ok: false, message: '只能编辑自己创建的课程' })
  }
  const editable = ['title', 'short', 'category', 'level', 'price', 'free', 'emoji', 'gradient']
  for (const k of editable) {
    if (req.body?.[k] !== undefined) c[k] = req.body[k]
  }
  res.json({ ok: true, course: { ...c, flag: state.courseFlags[c.id] || 'normal' } })
})

// POST /api/courses/:id/flag  上架 / 下架 / 移除新上线标签（管理员专属）
// body: { status: 'published' | 'offline' | 'normal' }
router.post('/:id/flag', requireAuth, requireRole('管理员'), (req, res) => {
  const id = Number(req.params.id)
  const c = state.courses.find((x) => x.id === id)
  if (!c) return res.status(404).json({ ok: false, message: '课程不存在' })
  const { status } = req.body || {}
  if (!['published', 'offline', 'normal'].includes(status)) {
    return res.status(400).json({ ok: false, message: '非法状态' })
  }
  state.courseFlags[id] = status
  res.json({ ok: true, course: { ...c, flag: status } })
})

export default router
