"""路由工厂 + 应用装配。

统一错误体（与旧 Node 后端 API 约定一致，前端 api/index.js 直接兼容）：
  4xx/5xx → { ok: false, message: "..." }
"""
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

from . import models  # noqa: F401  (确保 ORM 元数据注册)
from .bootstrap import create_all, seed
from .routers import auth, chat, courses, knowledge_bases, review, users


def _flatten(detail) -> dict:
    if isinstance(detail, dict):
        body = {k: v for k, v in detail.items() if k != "ok"}
        return {"ok": False, **body}
    return {"ok": False, "message": str(detail) or "请求失败"}


@asynccontextmanager
async def lifespan(_app):
    """启动时建表 + 幂等灌种子（支持 uvicorn rbac.app:app 直接部署）。"""
    create_all()
    seed()
    yield


def create_app() -> FastAPI:
    app = FastAPI(title="学研汇 RBAC API", version="1.0", lifespan=lifespan)

    @app.exception_handler(StarletteHTTPException)
    async def http_exception_handler(_request, exc: StarletteHTTPException):
        return JSONResponse(status_code=exc.status_code, content=_flatten(exc.detail))

    @app.exception_handler(RequestValidationError)
    async def validation_handler(_request, exc: RequestValidationError):
        first = exc.errors()[0]
        field = ".".join(str(x) for x in first.get("loc", []))
        return JSONResponse(
            status_code=400,
            content={"ok": False, "message": f"参数错误：{field} {first.get('msg', '')}"},
        )

    @app.get("/health")
    @app.get("/api/health")
    def health() -> dict:
        return {"ok": True, "rbac": True}

    # 与 Node 主后端路径对齐（/api 前缀），前端 Vite 代理可无缝切换后端
    app.include_router(auth.router, prefix="/api/auth", tags=["auth"])
    app.include_router(users.router, prefix="/api/users", tags=["users"])
    app.include_router(courses.router, prefix="/api/courses", tags=["courses"])
    app.include_router(knowledge_bases.router, prefix="/api/kb", tags=["kb"])
    app.include_router(review.router, prefix="/api/review", tags=["review"])
    app.include_router(chat.router, prefix="/api/sessions", tags=["chat"])
    return app


app = create_app()
