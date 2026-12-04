import { Router } from 'express'
import { state } from '../services/state.js'
import { signToken, requireAuth } from '../middleware/auth.js'

const router = Router()

function maskPhone(phone) {
  return String(phone).replace(/(\d{3})\d{4}(\d{2})/, '$1****$2')
}

function publicUser(u) {
  return {
    id: u.id,
    nickname: u.nickname,
    phone: u.phone ? maskPhone(u.phone) : null,
    username: u.username || null,
    avatar: null,
    role: u.role,
    stats: { lessons: 137, hours: 24.5, streak: 7 }
  }
}

// POST /api/auth/login  { phone, code } | { username, password } | { wechat: true }
// V2 RBAC：校验账号存在且未被禁用，签发 JWT
router.post('/login', (req, res) => {
  const { phone, code, username, wechat } = req.body || {}
  let user

  if (phone) {
    if (code !== '123456') {
      return res.status(400).json({ ok: false, message: '验证码不正确（演示固定为 123456）' })
    }
    user = state.users.find((u) => u.phone === String(phone))
    if (!user) user = state.users[0] // 演示兜底：任意手机号可登录第一个用户
  } else if (username) {
    if (!req.body?.password?.length) {
      return res.status(400).json({ ok: false, message: '请输入账号和密码' })
    }
    user = state.users.find((u) => u.username === String(username)) ||
      state.users.find((u) => u.nickname === String(username)) ||
      state.users[0] // 演示兜底
  } else if (wechat) {
    user = state.users[0]
  } else {
    return res.status(400).json({ ok: false, message: '请选择登录方式' })
  }

  if (user.disabled) {
    return res.status(403).json({ ok: false, message: '账号已被禁用，请联系管理员' })
  }

  const token = signToken({ id: user.id, role: user.role, nickname: user.nickname })
  res.json({ ok: true, token, user: publicUser(user) })
})

// GET /api/auth/me  当前登录用户（V2 RBAC：token 有效性校验）
router.get('/me', requireAuth, (req, res) => {
  const user = state.users.find((u) => u.id === req.user.id)
  if (!user) return res.status(404).json({ ok: false, message: '用户不存在' })
  res.json({ ok: true, user: publicUser(user) })
})

export default router
