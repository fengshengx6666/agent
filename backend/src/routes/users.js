import { Router } from 'express'
import { state } from '../services/state.js'
import { requireAuth, requireRole } from '../middleware/auth.js'

const router = Router()

// GET /api/users  用户列表（管理员专属）
router.get('/', requireAuth, requireRole('管理员'), (req, res) => {
  res.json({
    ok: true,
    users: state.users.map((u) => ({
      id: u.id,
      nickname: u.nickname,
      phone: u.phone ? String(u.phone).replace(/(\d{3})\d{4}(\d{2})/, '$1****$2') : null,
      role: u.role,
      disabled: !!u.disabled,
      createdAt: u.createdAt
    }))
  })
})

// POST /api/users/:id/role  修改角色  body: { role: '学员'|'讲师'|'管理员' }
router.post('/:id/role', requireAuth, requireRole('管理员'), (req, res) => {
  const u = state.users.find((x) => x.id === Number(req.params.id))
  if (!u) return res.status(404).json({ ok: false, message: '用户不存在' })
  const role = req.body?.role
  if (!['学员', '讲师', '管理员'].includes(role)) {
    return res.status(400).json({ ok: false, message: '非法角色' })
  }
  u.role = role
  res.json({ ok: true, user: u })
})

// POST /api/users/:id/disable  禁用 / 启用切换
router.post('/:id/disable', requireAuth, requireRole('管理员'), (req, res) => {
  const u = state.users.find((x) => x.id === Number(req.params.id))
  if (!u) return res.status(404).json({ ok: false, message: '用户不存在' })
  if (u.id === req.user.id) {
    return res.status(400).json({ ok: false, message: '不能禁用自己' })
  }
  u.disabled = !u.disabled
  res.json({ ok: true, user: u })
})

export default router
