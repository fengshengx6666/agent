import { Router } from 'express'
import { state } from '../services/state.js'
import { optionalAuth, requireAuth, requireRole } from '../middleware/auth.js'

const router = Router()

// GET /api/review  待审核内容列表（管理员专属）
router.get('/', requireAuth, requireRole('管理员'), (req, res) => {
  res.json({ ok: true, items: state.reviewItems })
})

// POST /api/review/:id/decision  通过 / 驳回（管理员专属） body: { pass: boolean }
router.post('/:id/decision', requireAuth, requireRole('管理员'), (req, res) => {
  const item = state.reviewItems.find((x) => x.id === Number(req.params.id))
  if (!item) return res.status(404).json({ ok: false, message: '条目不存在' })
  if (item.status !== '待审核') {
    return res.status(400).json({ ok: false, message: '该条目已处理' })
  }
  item.status = req.body?.pass ? '已通过' : '已驳回'
  item.reviewedBy = req.user.id
  item.reviewedAt = new Date().toISOString().slice(0, 16).replace('T', ' ')
  item.reviewNote = req.body?.pass ? null : (req.body?.note || '未通过审核')
  res.json({ ok: true, item })
})

export default router
