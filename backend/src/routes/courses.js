import { Router } from 'express'
import { state } from '../services/state.js'

const router = Router()

// GET /api/courses  课程列表（含上下架状态，聊天卡片同步用）
router.get('/', (req, res) => {
  res.json({
    ok: true,
    courses: state.courses.map((c) => ({ ...c, flag: state.courseFlags[c.id] || 'normal' }))
  })
})

// POST /api/courses/:id/flag  上架 / 下架 / 移除新上线标签
// body: { status: 'published' | 'offline' | 'normal' }
router.post('/:id/flag', (req, res) => {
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
