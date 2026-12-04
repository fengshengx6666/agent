import { Router } from 'express'
import { state } from '../services/state.js'
import { difyConfigured } from '../services/dify.js'
import { optionalAuth, requireAuth, requireRole } from '../middleware/auth.js'

const router = Router()

function ownerCheck(user, kb) {
  if (user.role === '管理员') return { ok: true }
  if (user.role === '讲师' && kb.ownerId === user.id) return { ok: true }
  return { ok: false, message: '只能操作自己创建的知识库' }
}

// GET /api/kb  知识库列表（讲师仅见自己的，管理员见全部；未登录返回全量供离线 Mock）
router.get('/', optionalAuth, (req, res) => {
  let bases = state.knowledgeBases
  if (req.user) {
    if (req.user.role === '讲师') {
      bases = bases.filter((b) => b.ownerId === req.user.id)
    } else if (req.user.role === '学员') {
      bases = []
    }
  }
  res.json({ ok: true, difyConfigured: difyConfigured(), bases })
})

// POST /api/kb  新建知识库（讲师 owner-scoped：自动写入 ownerId）
router.post('/', requireAuth, requireRole('讲师', '管理员'), (req, res) => {
  const name = (req.body?.name || '').trim() || `新知识库 ${state.kbSeq + 1}`
  const kb = {
    id: ++state.kbSeq,
    name,
    docCount: 0,
    difyId: 'kb_new_' + state.kbSeq,
    ownerId: req.user.role === '讲师' ? req.user.id : null,
    updatedAt: new Date().toISOString().slice(0, 10),
    status: '草稿'
  }
  state.knowledgeBases.push(kb)
  res.json({ ok: true, kb })
})

// POST /api/kb/:id/sync  同步到 Dify（讲师仅限自己的知识库）
router.post('/:id/sync', requireAuth, requireRole('讲师', '管理员'), (req, res) => {
  const kb = state.knowledgeBases.find((x) => x.id === Number(req.params.id))
  if (!kb) return res.status(404).json({ ok: false, message: '知识库不存在' })
  const check = ownerCheck(req.user, kb)
  if (!check.ok) return res.status(403).json({ ok: false, message: check.message })

  if (!difyConfigured()) {
    kb.status = '同步中'
    setTimeout(() => {
      kb.status = '运行中'
      kb.updatedAt = new Date().toISOString().slice(0, 10)
      kb.docCount += 2 + Math.floor(Math.random() * 9)
    }, 1800)
    return res.json({ ok: true, message: '同步任务已提交（Mock 模式）', kb })
  }

  // 真实 Dify：调用 dataset 接口（上传文档 / 重新索引）
  kb.status = '同步中'
  res.json({ ok: true, message: '同步任务已提交', kb })
})

export default router
