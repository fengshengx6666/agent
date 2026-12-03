import { Router } from 'express'

const router = Router()

// POST /api/auth/login  { phone, code } | { username, password } | { wechat: true }
// 演示实现：不做真实校验，返回统一用户结构；接入真实账号体系时替换
router.post('/login', (req, res) => {
  const { phone, code, username, password, wechat } = req.body || {}
  let nickname = '小明'
  if (wechat) nickname = '微信用户'
  else if (username) nickname = String(username)

  if (phone && code !== undefined && code !== '123456') {
    return res.status(400).json({ ok: false, message: '验证码不正确（演示固定为 123456）' })
  }
  if (username && password && !password.length) {
    return res.status(400).json({ ok: false, message: '请输入账号和密码' })
  }

  res.json({
    ok: true,
    user: {
      phone: phone ? String(phone).replace(/(\d{3})\d{4}(\d{2})/, '$1****$2') : null,
      username,
      wechat_openid: wechat ? 'demo-openid' : null,
      nickname,
      avatar: null,
      role: '学员',
      stats: { lessons: 137, hours: 24.5, streak: 7 }
    }
  })
})

export default router
