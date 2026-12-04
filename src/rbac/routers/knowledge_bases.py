"""知识库路由（§3.2.2 权限矩阵 + V2.1 Option A owner-scoped）。

- GET /kb：列表。无 token → 全量（离线演示兜底）；讲师 → 仅自己；学员 → 空；管理员 → 全部。
- POST /kb：创建（讲师/管理员），owner_id 服务端写入（拒客户端传值）。
- POST /kb/{id}/sync：同步（讲师仅限自己的，管理员绕过）。
"""
import datetime as dt

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from ..db import get_db
from ..models import KnowledgeBase
from ..schemas import KbCreateRequest
from ..security import CurrentUser, LecturerOrAdminUser, get_optional_user

router = APIRouter()


def _serialize(kb: KnowledgeBase) -> dict:
    return {
        "id": kb.id, "name": kb.name, "difyId": kb.dify_id, "ownerId": kb.owner_id,
        "docCount": kb.doc_count, "status": kb.status,
        "updatedAt": kb.updated_at.strftime("%Y-%m-%d") if kb.updated_at else None,
    }


def _next_id(db: Session) -> int:
    row = db.query(KnowledgeBase.id).order_by(KnowledgeBase.id.desc()).first()
    return (row[0] if row else 0) + 1


@router.get("")
def list_bases(user: CurrentUser | None = Depends(get_optional_user),
                db: Session = Depends(get_db)):
    q = db.query(KnowledgeBase)
    if user is not None:
        if user.role == "讲师":
            q = q.filter(KnowledgeBase.owner_id == user.id)
        elif user.role == "学员":
            return {"ok": True, "difyConfigured": False, "bases": []}
    rows = q.order_by(KnowledgeBase.id).all()
    # difyConfigured：Python 模块尚未接 Dify 真实接口（对齐 Node 响应契约）
    return {"ok": True, "difyConfigured": False, "bases": [_serialize(k) for k in rows]}


@router.post("")
def create_base(user: LecturerOrAdminUser, req: KbCreateRequest, db: Session = Depends(get_db)):
    kb_id = _next_id(db)
    kb = KnowledgeBase(
        name=req.name,
        dify_id=f"kb_new_{kb_id}",
        owner_id=user.id if user.role == "讲师" else None,
    )
    db.add(kb)
    db.commit()
    db.refresh(kb)
    return {"ok": True, "kb": _serialize(kb)}


@router.post("/{kb_id}/sync")
def sync_base(user: LecturerOrAdminUser, kb_id: int, db: Session = Depends(get_db)):
    kb = db.get(KnowledgeBase, kb_id)
    if kb is None:
        raise HTTPException(status_code=404, detail={"ok": False, "message": "知识库不存在"})
    if user.role != "管理员" and kb.owner_id != user.id:
        raise HTTPException(
            status_code=403, detail={"ok": False, "message": "只能操作自己创建的知识库"}
        )
    if kb.status == "同步中":
        raise HTTPException(status_code=400, detail={"ok": False, "message": "同步进行中，请稍后"})
    kb.status = "同步中"
    kb.updated_at = dt.datetime.now()
    db.commit()
    return {"ok": True, "kb": _serialize(kb), "message": "同步任务已提交（Mock 模式）"}
