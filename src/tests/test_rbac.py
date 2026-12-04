"""RBAC 模块单元测试。

覆盖 PRD V2 FR-01/02/05/06/07 + owner-scoped（V2.1 Option A）+ NFR-04/05。
运行：pytest tests/test_rbac.py -v
"""
import os
import sys

import pytest
from fastapi.testclient import TestClient

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from rbac.app import app  # noqa: E402
from rbac.bootstrap import create_all, seed  # noqa: E402
from rbac.db import SessionLocal, engine  # noqa: E402
from rbac.models import Base, Course, KnowledgeBase, ReviewItem, User  # noqa: E402
from rbac.security import sign_token  # noqa: E402


@pytest.fixture(scope="module")
def client():
    """每模块共享：全新临时库 + 灌种子数据。"""
    from sqlalchemy import create_engine
    from sqlalchemy.orm import sessionmaker

    tmp_url = "sqlite:///" + os.path.join(
        os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "test_rbac.db"
    )
    path = tmp_url.split("///")[-1]
    if os.path.exists(path):
        os.remove(path)

    # 重新指向临时库
    import rbac.db as dbmod
    old_engine, old_session = dbmod.engine, dbmod.SessionLocal
    test_engine = create_engine(tmp_url, connect_args={"check_same_thread": False}, future=True)
    from sqlalchemy import event

    @event.listens_for(test_engine, "connect")
    def _fk(c, _r):
        c.cursor().execute("PRAGMA foreign_keys=ON")

    Base.metadata.drop_all(bind=test_engine)
    Base.metadata.create_all(bind=test_engine)
    TestSession = sessionmaker(bind=test_engine, autoflush=False, expire_on_commit=False, future=True)
    dbmod.engine = test_engine
    dbmod.SessionLocal = TestSession
    # 各路由模块通过 `from ..db import get_db` 引用同一函数对象，
    # 其 __globals__ 是 rbac.db 模块字典 → 只需重绑 SessionLocal 全局量
    import rbac.db as dbmod
    dbmod.SessionLocal = TestSession

    _seed(TestSession)
    yield TestClient(app)
    Base.metadata.drop_all(bind=test_engine)
    test_engine.dispose()
    dbmod.engine, dbmod.SessionLocal = old_engine, old_session


def _seed(Slc):
    """最小种子（不依赖 bootstrap，避免对全局 SessionLocal 的耦合）。"""
    from datetime import datetime

    db = Slc()
    try:
        if db.query(User).count() == 0:
            db.add_all([
                User(id=1, username="xiaoming", nickname="小明", phone="13800008888", role="学员", disabled=0),
                User(id=2, username="wanglaoshi", nickname="王老师", phone="13900001234", role="讲师", disabled=0),
                User(id=3, username="admin", nickname="运营小美", phone="13700005678", role="管理员", disabled=0),
                User(id=4, username="testuser", nickname="测试用户", phone="13600000000", role="学员", disabled=1),
            ])
            db.flush()  # FK 立即约束：先落父表再插子表
            db.add_all([
                Course(id=1, title="React 18", short="React 18", author_id=None, flag="normal"),
                Course(id=2, title="TypeScript", short="TypeScript", author_id=2, flag="normal"),
            ])
            db.add_all([
                KnowledgeBase(id=1, name="前端知识库", dify_id="kb_fe_001", owner_id=2),
                KnowledgeBase(id=2, name="后端知识库", dify_id="kb_be_002", owner_id=None),
            ])
            db.add_all([
                ReviewItem(id=1, type="课程资料", title="React 第 9 讲 PPT",
                           submitted_by=1, status="待审核"),
                ReviewItem(id=2, type="问答帖", title="退款流程讨论",
                           submitted_by=1, status="待审核"),
            ])
        db.commit()
    finally:
        db.close()


def _login(client, **body) -> str:
    r = client.post("/api/auth/login", json=body)
    assert r.status_code == 200, r.text
    return r.json()["token"]


def _tok(client, role) -> str:
    return {
        "学员": _login(client, phone="13800008888", code="123456"),
        "讲师": _login(client, username="wanglaoshi", password="x"),
        "管理员": _login(client, username="admin", password="x"),
    }[role]


def _auth(token: str):
    return {"Authorization": f"Bearer {token}"}


# ============ FR-01 JWT 认证 ============

class TestJWTAuth:
    def test_login_phone_returns_token_and_user(self, client):
        r = client.post("/api/auth/login", json={"phone": "13800008888", "code": "123456"})
        assert r.status_code == 200
        data = r.json()
        assert data["ok"] is True
        assert data["token"]
        assert data["user"]["role"] == "学员"
        assert data["user"]["id"] == 1

    def test_login_wrong_code_400(self, client):
        r = client.post("/api/auth/login", json={"phone": "13800008888", "code": "000000"})
        assert r.status_code == 400
        assert r.json()["ok"] is False

    def test_disabled_user_login_403(self, client):
        r = client.post("/api/auth/login", json={"phone": "13600000000", "code": "123456"})
        assert r.status_code == 403
        assert "禁用" in r.json()["message"]

    def test_me_with_valid_token(self, client):
        tok = _tok(client, "讲师")
        r = client.get("/api/auth/me", headers=_auth(tok))
        assert r.status_code == 200
        assert r.json()["user"]["role"] == "讲师"

    def test_me_without_token_401(self, client):
        assert client.get("/api/auth/me").status_code == 401

    def test_me_with_tampered_token_401(self, client):
        tok = _tok(client, "学员")
        bad = tok[:-4] + ("AAAA" if not tok.endswith("AAAA") else "BBBB")
        assert client.get("/api/auth/me", headers=_auth(bad)).status_code == 401

    def test_login_by_username_any_password(self, client):
        r = client.post("/api/auth/login", json={"username": "admin", "password": "anything"})
        assert r.status_code == 200 and r.json()["user"]["role"] == "管理员"


# ============ FR-02 鉴权中间件 ============

class TestAuthMiddleware:
    def test_users_endpoint_requires_admin(self, client):
        assert client.get("/api/users").status_code == 401
        assert client.get("/api/users", headers=_auth(_tok(client, "学员"))).status_code == 403
        assert client.get("/api/users", headers=_auth(_tok(client, "讲师"))).status_code == 403
        r = client.get("/api/users", headers=_auth(_tok(client, "管理员")))
        assert r.status_code == 200
        assert len(r.json()["users"]) == 4

    def test_review_requires_admin(self, client):
        assert client.get("/api/review", headers=_auth(_tok(client, "学员"))).status_code == 403
        assert client.get("/api/review", headers=_auth(_tok(client, "管理员"))).status_code == 200

    def test_course_flag_requires_admin(self, client):
        r = client.post("/api/courses/1/flag", json={"status": "published"}, headers=_auth(_tok(client, "学员")))
        assert r.status_code == 403
        r = client.post("/api/courses/1/flag", json={"status": "published"}, headers=_auth(_tok(client, "管理员")))
        assert r.status_code == 200
        assert r.json()["course"]["flag"] == "published"

    def test_error_body_shape(self, client):
        r = client.get("/api/users")
        assert r.json() == {"ok": False, "message": "未登录", "unauthorized": True}


# ============ FR-05 用户管理 ============

class TestUserManagement:
    def test_admin_changes_role(self, client):
        admin = _tok(client, "管理员")
        r = client.post("/api/users/4/role", json={"role": "讲师"}, headers=_auth(admin))
        assert r.status_code == 200 and r.json()["user"]["role"] == "讲师"
        # 恢复，避免污染后续用例（学员 token 依赖 user1 仍为学员）
        r2 = client.post("/api/users/4/role", json={"role": "学员"}, headers=_auth(admin))
        assert r2.json()["user"]["role"] == "学员"

    def test_admin_cannot_disable_self(self, client):
        admin = _tok(client, "管理员")
        r = client.post("/api/users/3/disable", headers=_auth(admin))
        assert r.status_code == 400

    def test_admin_can_disable_other(self, client):
        admin = _tok(client, "管理员")
        r = client.post("/api/users/4/disable", headers=_auth(admin))
        assert r.status_code == 200 and r.json()["user"]["disabled"] is False  # 4 已是禁用→启用

    def test_invalid_role_rejected(self, client):
        admin = _tok(client, "管理员")
        r = client.post("/api/users/1/role", json={"role": "超级管理员"}, headers=_auth(admin))
        assert r.status_code == 400


# ============ FR-06 讲师 owner-scoped（V2.1 Option A）============

class TestInstructorOwnerScoped:
    def test_instructor_creates_course_with_author_id(self, client):
        tok = _tok(client, "讲师")
        r = client.post("/api/courses", json={"title": "王老师新课"}, headers=_auth(tok))
        assert r.status_code == 200
        c = r.json()["course"]
        assert c["authorId"] == 2  # 讲师本人 id

    def test_instructor_edits_own_course(self, client):
        tok = _tok(client, "讲师")
        # course 2 author_id=2（讲师）
        r = client.post("/api/courses/2", json={"title": "改名"}, headers=_auth(tok))
        assert r.status_code == 200 and r.json()["course"]["title"] == "改名"

    def test_instructor_cannot_edit_others_course_403(self, client):
        tok = _tok(client, "讲师")
        r = client.post("/api/courses/1", json={"title": "x"}, headers=_auth(tok))  # course 1 无主
        assert r.status_code == 403
        assert "自己" in r.json()["message"]

    def test_admin_bypasses_owner_check(self, client):
        admin = _tok(client, "管理员")
        r = client.post("/api/courses/2", json={"title": "管理员改"}, headers=_auth(admin))
        assert r.status_code == 200

    def test_student_cannot_create_course_403(self, client):
        tok = _tok(client, "学员")
        r = client.post("/api/courses", json={"title": "x"}, headers=_auth(tok))
        assert r.status_code == 403

    def test_admin_creates_platform_course_null_author(self, client):
        admin = _tok(client, "管理员")
        r = client.post("/api/courses", json={"title": "平台课"}, headers=_auth(admin))
        assert r.json()["course"]["authorId"] is None

    def test_instructor_kb_scope(self, client):
        tok = _tok(client, "讲师")
        r = client.get("/api/kb", headers=_auth(tok))
        bases = r.json()["bases"]
        assert all(b["ownerId"] == 2 for b in bases)

    def test_student_kb_list_empty(self, client):
        r = client.get("/api/kb", headers=_auth(_tok(client, "学员")))
        assert r.json()["bases"] == []

    def test_anonymous_kb_list_full(self, client):
        """离线演示兜底：无 token 返回全量。"""
        assert len(client.get("/api/kb").json()["bases"]) == 2

    def test_instructor_creates_kb_with_owner(self, client):
        tok = _tok(client, "讲师")
        r = client.post("/api/kb", json={"name": "王的知识库"}, headers=_auth(tok))
        assert r.json()["kb"]["ownerId"] == 2

    def test_instructor_cannot_sync_others_kb_403(self, client):
        tok = _tok(client, "讲师")
        r = client.post("/api/kb/2/sync", headers=_auth(tok))  # kb 2 owner_id=null
        assert r.status_code == 403

    def test_admin_syncs_any_kb(self, client):
        admin = _tok(client, "管理员")
        r = client.post("/api/kb/2/sync", headers=_auth(admin))
        assert r.status_code == 200

    def test_course_list_filtered_for_lecturer(self, client):
        tok = _tok(client, "讲师")
        titles = [c["title"] for c in client.get("/api/courses", headers=_auth(tok)).json()["courses"]]
        assert "React 18" in titles  # 平台课程可见
        assert len(client.get("/api/courses", headers=_auth(_tok(client, "管理员"))).json()["courses"]) >= 2


# ============ AI 会话（§3.2.4）============

class TestChatSessions:
    def test_session_owner_and_message_flow(self, client):
        stu = _tok(client, "学员")
        s = client.post("/api/sessions", json={"title": "t"}, headers=_auth(stu)).json()["session"]
        m = client.post(
            f"/api/sessions/{s['id']}/messages",
            json={"role": "assistant", "content": "::course:1::", "course_refs": [1]},
            headers=_auth(stu),
        ).json()["message"]
        assert m["courseRefs"] == [1]
        msgs = client.get(f"/api/sessions/{s['id']}/messages", headers=_auth(stu)).json()["messages"]
        assert len(msgs) == 1

    def test_soft_delete_hides_session(self, client):
        stu = _tok(client, "学员")
        s = client.post("/api/sessions", json={}, headers=_auth(stu)).json()["session"]
        assert client.delete(f"/api/sessions/{s['id']}", headers=_auth(stu)).status_code == 200
        remaining = client.get("/api/sessions", headers=_auth(stu)).json()["sessions"]
        assert s["id"] not in [x["id"] for x in remaining]

    def test_admin_audit_sees_all_users(self, client):
        stu = _tok(client, "学员")
        admin = _tok(client, "管理员")
        client.post("/api/sessions", json={"title": "stu-s"}, headers=_auth(stu))
        r = client.get("/api/sessions/all", headers=_auth(admin))
        assert r.status_code == 200 and len(r.json()["sessions"]) >= 1
        assert client.get("/api/sessions/all", headers=_auth(stu)).status_code == 403

    def test_user_cannot_access_other_user_session(self, client):
        stu = _tok(client, "学员")
        tea = _tok(client, "讲师")
        s = client.post("/api/sessions", json={}, headers=_auth(stu)).json()["session"]
        assert client.get(f"/api/sessions/{s['id']}/messages", headers=_auth(tea)).status_code == 403


# ============ 回归（NFR-05）============

class TestRegression:
    def test_health(self, client):
        assert client.get("/api/health").json() == {"ok": True, "rbac": True}
        # /health 别名保留（裸端口探活）
        assert client.get("/health").json() == {"ok": True, "rbac": True}

    def test_anonymous_courses_public(self, client):
        """联调对齐：匿名 GET /courses 公开（与 Node optionalAuth 一致，首页未登录可浏览）"""
        r = client.get("/api/courses")
        assert r.status_code == 200
        assert len(r.json()["courses"]) >= 2

    def test_kb_list_contract_with_dify_flag(self, client):
        """联调对齐：GET /kb 响应含 difyConfigured 字段（与 Node 契约一致）"""
        r = client.get("/api/kb")
        assert r.status_code == 200 and r.json()["difyConfigured"] is False

    def test_review_decision_flow(self, client):
        admin = _tok(client, "管理员")
        r = client.post("/api/review/1/decision", json={"pass": True, "note": None}, headers=_auth(admin))
        assert r.status_code == 200
        item = r.json()["item"]
        assert item["status"] == "已通过" and item["reviewedBy"] == 3
        # 重复处理 → 400
        assert client.post("/api/review/1/decision", json={"pass": True}, headers=_auth(admin)).status_code == 400
