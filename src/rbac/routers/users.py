"""用户管理路由（FR-05）：列表 / 改角色 / 禁启用 —— 管理员专属。"""
import datetime as dt

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from ..db import get_db
from ..models import User
from ..schemas import SetRoleRequest
from ..security import AdminUser

router = APIRouter()


def _public(u: User) -> dict:
    return {
        "id": u.id,
        "nickname": u.nickname,
        "phone": (
            u.phone[:3] + "****" + u.phone[-4:] if u.phone and len(u.phone) >= 7 else u.phone
        ),
        "role": u.role,
        "disabled": bool(u.disabled),
        "created_at": u.created_at.strftime("%Y-%m-%d") if u.created_at else None,
    }


@router.get("")
def list_users(user: AdminUser, db: Session = Depends(get_db)) -> dict:
    rows = db.query(User).order_by(User.id).all()
    return {"ok": True, "users": [_public(u) for u in rows]}


@router.post("/{user_id}/role")
def set_role(user: AdminUser, user_id: int, req: SetRoleRequest, db: Session = Depends(get_db)):
    target = db.get(User, user_id)
    if target is None:
        raise HTTPException(status_code=404, detail={"ok": False, "message": "用户不存在"})
    target.role = req.role
    target.updated_at = dt.datetime.now()
    db.commit()
    return {"ok": True, "user": _public(target)}


@router.post("/{user_id}/disable")
def toggle_disable(user: AdminUser, user_id: int, db: Session = Depends(get_db)):
    target = db.get(User, user_id)
    if target is None:
        raise HTTPException(status_code=404, detail={"ok": False, "message": "用户不存在"})
    if target.id == user.id:
        raise HTTPException(status_code=400, detail={"ok": False, "message": "不能禁用自己"})
    target.disabled = 0 if target.disabled else 1
    target.updated_at = dt.datetime.now()
    db.commit()
    return {"ok": True, "user": _public(target)}
