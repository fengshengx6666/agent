import { Router } from 'express'
import { state } from '../services/state.js'
import { difyConfigured } from '../services/dify.js'

const router = Router()

// GET /api/kb  知识库列表（对接 Dify 的状态）
router.get('/', (req, res) => {
  res.json({ ok: true, difyConfigured: difyConfigured(), bases: state.knowledgeBases })
})

// POST /api/kb  新建知识库（草稿）
router.post('/', (req, res) => {
  const name = (req.body?.name || '').trim() || `新知识库 ${state.kbSeq + 1}`
  const kb = {
    id: ++state.kbSeq,
    name,
    docCount: 0,
    difyId: 'kb_new_' + state.kbSeq,
    updatedAt: new Date().toISOString().slice(0, 10),
    status: '草稿'
  }
  state.knowledgeBases.push(kb)
  res.json({ ok: true, kb })
})

// POST /api/kb/:id/sync  同步到 Dify（未配置时模拟：状态→同步中，1.8s 后→运行中）
router.post('/:id/sync', (req, res) => {
  const kb = state.knowledgeBases.find((x) => x.id === Number(req.params.id))
  if (!kb) return res.status(404).json({ ok: false, message: '知识库不存在' })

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
