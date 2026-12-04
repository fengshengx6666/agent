"""认证路由：登录签发 JWT（FR-01）+ /me（NFR：token 有效性校验）。"""
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from ..db import get_db
from ..models import User
from ..schemas import LoginRequest, LoginResponse
from ..security import AnyUser, sign_token

router = APIRouter()

DEMO_CODE = "123456"  # 演示态固定验证码（与 Node 后端一致）


def _find_user(db: Session, req: LoginRequest) -> User | None:
    if req.phone:
        return db.query(User).filter(User.phone == str(req.phone)).first()
    if req.username:
        return (
            db.query(User)
            .filter((User.username == req.username) | (User.nickname == req.username))
            .first()
        )
    if req.wechat:
        return db.query(User).filter(User.wechat_openid == "demo-openid").first()
    return None


@router.post("/login", response_model=LoginResponse)
def login(req: LoginRequest, db: Session = Depends(get_db)):
    if req.phone:
        if req.code != DEMO_CODE:
            raise HTTPException(
                status_code=400,
                detail={"ok": False, "message": "验证码不正确（演示固定为 123456）"},
            )
    elif req.username and not req.password:
        raise HTTPException(
            status_code=400, detail={"ok": False, "message": "请输入账号和密码"}
        )

    user = _find_user(db, req)
    if user is None:
        raise HTTPException(status_code=404, detail={"ok": False, "message": "用户不存在"})
    if user.disabled:
        raise HTTPException(
            status_code=403, detail={"ok": False, "message": "账号已被禁用，请联系管理员"}
        )

    token = sign_token(user.id, user.role, user.nickname)
    return LoginResponse(ok=True, token=token, user=user.public_dict())


@router.get("/me")
def me(user: AnyUser, db: Session = Depends(get_db)):
    u = db.get(User, user.id)
    if u is None:
        raise HTTPException(status_code=404, detail={"ok": False, "message": "用户不存在"})
    return {"ok": True, "user": u.public_dict()}
