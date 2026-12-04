"""内容审核路由（§3.2.3）：列表/决策仅管理员；提交任何登录用户。"""
import datetime as dt

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from ..db import get_db
from ..models import ReviewItem
from ..schemas import ReviewDecisionRequest
from ..security import AdminUser, AnyUser

router = APIRouter()


def _serialize(r: ReviewItem) -> dict:
    return {
        "id": r.id, "type": r.type, "title": r.title, "content": r.content,
        "submittedBy": r.submitted_by, "status": r.status, "reviewedBy": r.reviewed_by,
        "reviewedAt": r.reviewed_at.strftime("%Y-%m-%d %H:%M") if r.reviewed_at else None,
        "reviewNote": r.review_note,
        "user": f"用户{r.submitted_by}" if r.submitted_by else "用户·匿名",
        "time": r.created_at.strftime("%Y-%m-%d %H:%M") if r.created_at else None,
    }


@router.get("")
def list_items(user: AdminUser, db: Session = Depends(get_db)):
    rows = db.query(ReviewItem).order_by(ReviewItem.id.desc()).all()
    return {"ok": True, "items": [_serialize(r) for r in rows]}


@router.post("/submit")
def submit(user: AnyUser, db: Session = Depends(get_db)):
    """提交待审核内容（学员/讲师/管理员均可）。"""
    r = ReviewItem(type="问答帖", title="（待补充）", submitted_by=user.id)
    db.add(r)
    db.commit()
    db.refresh(r)
    return {"ok": True, "item": _serialize(r)}


@router.post("/{item_id}/decision")
def decide(user: AdminUser, item_id: int, req: ReviewDecisionRequest, db: Session = Depends(get_db)):
    item = db.get(ReviewItem, item_id)
    if item is None:
        raise HTTPException(status_code=404, detail={"ok": False, "message": "条目不存在"})
    if item.status != "待审核":
        raise HTTPException(status_code=400, detail={"ok": False, "message": "该条目已处理"})
    item.status = "已通过" if req.approved else "已驳回"
    item.reviewed_by = user.id
    item.reviewed_at = dt.datetime.now()
    item.review_note = req.note if not req.approved else None
    db.commit()
    return {"ok": True, "item": _serialize(item)}
