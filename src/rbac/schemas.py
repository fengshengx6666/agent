"""Pydantic 请求/响应模型（校验层）。"""
from pydantic import BaseModel, Field


class LoginRequest(BaseModel):
    phone: str | None = None
    code: str | None = None
    username: str | None = None
    password: str | None = None
    wechat: bool | None = None


class LoginResponse(BaseModel):
    ok: bool = True
    token: str
    user: dict


class UserInfo(BaseModel):
    id: int
    nickname: str
    phone: str | None = None
    username: str | None = None
    wechat_openid: str | None = None
    avatar: str | None = None
    role: str
    disabled: bool = False
    created_at: str | None = None


class SetRoleRequest(BaseModel):
    role: str = Field(pattern=r"^(学员|讲师|管理员)$")


class CourseCreateRequest(BaseModel):
    title: str = Field(min_length=1, max_length=128)
    category: str = "未分类"
    emoji: str | None = None
    gradient: str | None = None
    description: str | None = None
    lessons: int = Field(default=0, ge=0)
    level: str = Field(default="入门", pattern=r"^(入门|中级|进阶)$")
    price: int = Field(default=0, ge=0)
    free: bool = False


class CourseUpdateRequest(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=128)
    short: str | None = None
    category: str | None = None
    level: str | None = Field(default=None, pattern=r"^(入门|中级|进阶)$")
    price: int | None = Field(default=None, ge=0)
    free: bool | None = None
    emoji: str | None = None
    gradient: str | None = None


class CourseFlagRequest(BaseModel):
    status: str = Field(pattern=r"^(normal|published|offline)$")


class KbCreateRequest(BaseModel):
    name: str = Field(min_length=1, max_length=128)


class ReviewDecisionRequest(BaseModel):
    """审核决策。字段 `pass` 为 Python 关键字，Pydantic 以别名接收、以 `approved` 存储。"""

    approved: bool = Field(alias="pass")
    note: str | None = Field(default=None, max_length=512)

    model_config = {"populate_by_name": True}
