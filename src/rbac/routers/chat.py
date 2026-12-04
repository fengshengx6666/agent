"""AI 会话路由（§3.2.4 权限矩阵）：会话/消息归属用户，软删；管理员审计视图。"""
import datetime as dt
import json

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session

from ..db import get_db
from ..models import ChatMessage, ChatSession
from ..security import AdminUser, AnyUser

router = APIRouter()


class SessionCreateRequest(BaseModel):
    title: str = "新会话"
    dify_conversation_id: str | None = None


class MessageCreateRequest(BaseModel):
    role: str = "user"
    content: str = ""
    course_refs: list[int] | None = None


def _session_dict(s: ChatSession) -> dict:
    return {
        "id": s.id, "userId": s.user_id, "title": s.title,
        "difyConversationId": s.dify_conversation_id,
        "createdAt": s.created_at.strftime("%Y-%m-%d %H:%M") if s.created_at else None,
    }


def _message_dict(m: ChatMessage) -> dict:
    refs = None
    if m.course_refs:
        try:
            refs = json.loads(m.course_refs)
        except json.JSONDecodeError:
            refs = None
    return {
        "id": m.id, "sessionId": m.session_id, "role": m.role, "content": m.content,
        "courseRefs": refs,
        "createdAt": m.created_at.strftime("%Y-%m-%d %H:%M:%S") if m.created_at else None,
    }


def _owned_session(user: AnyUser, session_id: int, db: Session) -> ChatSession:
    s = db.get(ChatSession, session_id)
    if s is None:
        raise HTTPException(status_code=404, detail={"ok": False, "message": "会话不存在"})
    if s.user_id != user.id:
        # 管理员可跨用户查看（§3.2.4 查看所有用户会话）
        if user.role != "管理员":
            raise HTTPException(status_code=403, detail={"ok": False, "message": "无权访问该会话"})
    return s


@router.get("")
def list_sessions(user: AnyUser, db: Session = Depends(get_db)):
    q = db.query(ChatSession).filter(ChatSession.deleted_at.is_(None))
    if user.role != "管理员":
        q = q.filter(ChatSession.user_id == user.id)
    rows = q.order_by(ChatSession.updated_at.desc()).all()
    return {"ok": True, "sessions": [_session_dict(s) for s in rows]}


@router.post("")
def create_session(user: AnyUser, req: SessionCreateRequest, db: Session = Depends(get_db)):
    s = ChatSession(title=req.title, dify_conversation_id=req.dify_conversation_id, user_id=user.id)
    db.add(s)
    db.commit()
    db.refresh(s)
    return {"ok": True, "session": _session_dict(s)}


@router.delete("/{session_id}")
def delete_session(user: AnyUser, session_id: int, db: Session = Depends(get_db)):
    s = _owned_session(user, session_id, db)
    s.deleted_at = dt.datetime.now()  # 软删（消息随会话保留，供审计）
    db.commit()
    return {"ok": True, "id": s.id}


@router.get("/{session_id}/messages")
def list_messages(user: AnyUser, session_id: int, db: Session = Depends(get_db)):
    s = _owned_session(user, session_id, db)
    rows = (
        db.query(ChatMessage)
        .filter(ChatMessage.session_id == s.id)
        .order_by(ChatMessage.id.asc())
        .all()
    )
    return {"ok": True, "messages": [_message_dict(m) for m in rows]}


@router.post("/{session_id}/messages")
def add_message(user: AnyUser, session_id: int, req: MessageCreateRequest,
                 db: Session = Depends(get_db)):
    s = _owned_session(user, session_id, db)
    if s.user_id != user.id:
        raise HTTPException(status_code=403, detail={"ok": False, "message": "无权写入他人会话"})
    if req.role not in ("user", "assistant", "system"):
        raise HTTPException(status_code=400, detail={"ok": False, "message": "非法 role"})
    m = ChatMessage(
        session_id=s.id,
        role=req.role,
        content=req.content,
        course_refs=json.dumps(req.course_refs, separators=(",", ":")) if req.course_refs else None,
    )
    db.add(m)
    s.updated_at = dt.datetime.now()
    db.commit()
    db.refresh(m)
    return {"ok": True, "message": _message_dict(m)}


@router.get("/all", include_in_schema=False)
def audit_sessions(user: AdminUser, db: Session = Depends(get_db)):
    """管理员审计：所有用户活跃会话。注意：必须注册在 /{session_id} 之前。"""
    rows = (
        db.query(ChatSession)
        .filter(ChatSession.deleted_at.is_(None))
        .order_by(ChatSession.updated_at.desc())
        .all()
    )
    return {"ok": True, "sessions": [_session_dict(s) for s in rows]}
