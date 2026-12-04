"""JWT 签发 / 校验 + FastAPI 鉴权依赖（NFR-01/02：无状态，密钥可配置）。

payload: { sub: user.id, role, nickname, exp } —— 不含密码等敏感字段。
"""
import datetime as dt
from typing import Annotated

import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from .config import get_settings

_bearer = HTTPBearer(auto_error=False)

ROLE_ORDER = {"学员": 1, "讲师": 2, "管理员": 3}
ROLE_ADMIN = "管理员"
ROLE_LECTURER = "讲师"


def sign_token(user_id: int, role: str, nickname: str) -> str:
    settings = get_settings()
    now = dt.datetime.now(dt.timezone.utc)
    return jwt.encode(
        {
            "sub": str(user_id),
            "uid": user_id,
            "role": role,
            "nickname": nickname,
            "iat": now,
            "exp": now + dt.timedelta(minutes=settings.jwt_expires_minutes),
        },
        settings.jwt_secret,
        algorithm=settings.jwt_algorithm,
    )


def decode_token(token: str) -> dict:
    settings = get_settings()
    return jwt.decode(token, settings.jwt_secret, algorithms=[settings.jwt_algorithm])


class CurrentUser:
    """注入依赖：等价于旧后端的 req.user = { id, role, nickname }。"""

    __slots__ = ("id", "role", "nickname")

    def __init__(self, user_id: int, role: str, nickname: str):
        self.id = user_id
        self.role = role
        self.nickname = nickname


def get_current_user(
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(_bearer)],
) -> CurrentUser:
    if credentials is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={"ok": False, "message": "未登录", "unauthorized": True},
        )
    try:
        payload = decode_token(credentials.credentials)
    except jwt.ExpiredSignatureError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={"ok": False, "message": "登录已过期", "unauthorized": True},
        ) from None
    except jwt.InvalidTokenError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={"ok": False, "message": "登录已失效", "unauthorized": True},
        ) from None
    try:
        uid = int(payload.get("uid") or payload.get("sub"))
    except (TypeError, ValueError):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={"ok": False, "message": "无效 token", "unauthorized": True},
        ) from None
    return CurrentUser(uid, str(payload.get("role", "学员")), str(payload.get("nickname", "")))


def require_role(*roles: str):
    """角色门控工厂：get_current_user 之后使用。"""

    def checker(user: Annotated[CurrentUser, Depends(get_current_user)]) -> CurrentUser:
        if user.role not in roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail={"ok": False, "message": f"需要{'/'.join(roles)}权限"},
            )
        return user

    return checker


# 常用组合（FR-07 权限矩阵）
AdminUser = Annotated[CurrentUser, Depends(require_role(ROLE_ADMIN))]
LecturerOrAdminUser = Annotated[CurrentUser, Depends(require_role(ROLE_LECTURER, ROLE_ADMIN))]
AnyUser = Annotated[CurrentUser, Depends(get_current_user)]


def get_optional_user(
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(_bearer)],
) -> CurrentUser | None:
    """公开端点用：token 合法则挂载用户，否则返回 None（不 401）。"""
    if credentials is None:
        return None
    try:
        payload = decode_token(credentials.credentials)
    except jwt.PyJWTError:
        return None
    try:
        uid = int(payload.get("uid") or payload.get("sub"))
    except (TypeError, ValueError):
        return None
    return CurrentUser(uid, str(payload.get("role", "学员")), str(payload.get("nickname", "")))
