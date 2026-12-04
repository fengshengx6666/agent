"""课程路由（FR-07 + V2.1 Option A owner-scoped）。

- GET /courses：公开（前端课程卡片）。讲师仅见自己的 + 平台课程；管理员见全部。
- POST /courses：讲师创建（author_id 服务端写入，拒客户端传值）。
- POST /courses/{id}：编辑 —— 讲师仅限自己（403 owner mismatch），管理员绕过。
- POST /courses/{id}/flag：上下架 —— 仅管理员。
"""
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from ..db import get_db
from ..models import Course
from ..schemas import CourseCreateRequest, CourseFlagRequest, CourseUpdateRequest
from ..security import AdminUser, CurrentUser, LecturerOrAdminUser, get_optional_user

router = APIRouter()


def _serialize(c: Course) -> dict:
    return {
        "id": c.id, "title": c.title, "short": c.short, "category": c.category,
        "emoji": c.emoji, "gradient": c.gradient, "description": c.description,
        "progress": c.progress, "lessons": c.lessons, "level": c.level,
        "price": c.price, "free": bool(c.free), "authorId": c.author_id,
        "flag": c.flag,
        "updatedAt": c.updated_at.strftime("%Y-%m-%d") if c.updated_at else None,
    }


@router.get("")
def list_courses(user: CurrentUser | None = Depends(get_optional_user),
                 db: Session = Depends(get_db)):
    """公开端点（对齐 Node optionalAuth）：讲师 token 仅见自己的 + 平台课程，其余全量。"""
    q = db.query(Course)
    if user is not None and user.role == "讲师":
        q = q.filter((Course.author_id == user.id) | (Course.author_id.is_(None)))
    rows = q.order_by(Course.id).all()
    return {"ok": True, "courses": [_serialize(c) for c in rows]}


@router.post("")
def create_course(user: LecturerOrAdminUser, req: CourseCreateRequest, db: Session = Depends(get_db)):
    c = Course(
        title=req.title,
        short=req.title[:12],
        category=req.category,
        emoji=req.emoji or "📗",
        gradient=req.gradient or "linear-gradient(135deg,#a1c4fd,#c2e9fb)",
        description=req.description,
        lessons=req.lessons,
        level=req.level,
        price=req.price,
        free=req.free,
        # owner-scoped：讲师写入自己；管理员创建平台课程（author_id=null）
        author_id=user.id if user.role == "讲师" else None,
    )
    db.add(c)
    db.commit()
    db.refresh(c)
    return {"ok": True, "course": _serialize(c)}


@router.post("/{course_id}")
def update_course(user: LecturerOrAdminUser, course_id: int, req: CourseUpdateRequest,
                  db: Session = Depends(get_db)):
    c = db.get(Course, course_id)
    if c is None:
        raise HTTPException(status_code=404, detail={"ok": False, "message": "课程不存在"})
    if user.role == "讲师" and c.author_id != user.id:
        raise HTTPException(
            status_code=403, detail={"ok": False, "message": "只能编辑自己创建的课程"}
        )
    for field in ("title", "short", "category", "level", "price", "free", "emoji", "gradient"):
        val = getattr(req, field)
        if val is not None:
            setattr(c, field, val)
    db.commit()
    return {"ok": True, "course": _serialize(c)}


@router.post("/{course_id}/flag")
def set_flag(user: AdminUser, course_id: int, req: CourseFlagRequest, db: Session = Depends(get_db)):
    c = db.get(Course, course_id)
    if c is None:
        raise HTTPException(status_code=404, detail={"ok": False, "message": "课程不存在"})
    c.flag = req.status
    db.commit()
    return {"ok": True, "course": _serialize(c)}
