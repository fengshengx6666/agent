/**
 * V2 RBAC：JWT 认证与角色校验中间件。
 * JWT_SECRET 未配置时使用开发默认值（NFR-01）。
 */
import jwt from 'jsonwebtoken'

const JWT_SECRET = process.env.JWT_SECRET || 'xxy-dev-secret'
const JWT_EXPIRES = '7d'

export function signToken(user) {
  return jwt.sign(
    { sub: user.id, role: user.role, nickname: user.nickname },
    JWT_SECRET,
    { expiresIn: JWT_EXPIRES }
  )
}

export function verifyToken(token) {
  try {
    return jwt.verify(token, JWT_SECRET)
  } catch {
    return null
  }
}

/** 必须登录：解析 Bearer token → req.user，失败 401 */
export function requireAuth(req, res, next) {
  const header = req.headers.authorization || ''
  const token = header.startsWith('Bearer ') ? header.slice(7) : null
  if (!token) return res.status(401).json({ ok: false, message: '未登录', unauthorized: true })
  const payload = verifyToken(token)
  if (!payload) return res.status(401).json({ ok: false, message: '登录已失效', unauthorized: true })
  req.user = { id: payload.sub, role: payload.role, nickname: payload.nickname }
  next()
}

/** 可选登录：有合法 token 则挂载 req.user，无 token 放行（离线 Mock 场景） */
export function optionalAuth(req, res, next) {
  const header = req.headers.authorization || ''
  if (header.startsWith('Bearer ')) {
    const payload = verifyToken(header.slice(7))
    if (payload) req.user = { id: payload.sub, role: payload.role, nickname: payload.nickname }
  }
  next()
}

/** 角色门控：requireAuth 之后使用 */
export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) return res.status(401).json({ ok: false, message: '未登录', unauthorized: true })
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ ok: false, message: `需要${roles.join('/')}权限` })
    }
    next()
  }
}
