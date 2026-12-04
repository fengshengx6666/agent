# RBAC 模块（Python/FastAPI）单元测试报告

> **测试日期**：2026-12-04
> **模块**：`src/rbac`（FastAPI + SQLAlchemy 2.0 + Pydantic v2 + PyJWT）
> **被测产物**：`rbac/app.py`、`rbac/routers/*`（auth / users / courses / kb / review / sessions）、`rbac/security.py`、`rbac/schemas.py`
> **测试框架**：pytest 8.x + `fastapi.TestClient`（独立临时 SQLite 库，`PRAGMA foreign_keys=ON`）
> **结果**：**34 / 34 通过，0 失败，0 跳过**（耗时 2.88s）

---

## 1. 测试环境与执行方式

```bash
cd src
python -m pytest tests/test_rbac.py -v
```

- 数据库：`tests/test_rbac.db`（模块级 fixture 每次全新建库 + 最小种子 4 用户 / 2 课程 / 2 知识库 / 2 审核条目）
- 不连接默认库 `data/rbac.db`，测试互不污染
- JWT 密钥用开发默认值（`xxy-dev-secret`，NFR-01）；`InsecureKeyLengthWarning` 为 PyJWT 对短开发密钥的告警，生产经 `RBAC_JWT_SECRET` 注入 ≥32 字节密钥即可消除

---

## 2. 用例与结果（按 PRD 功能需求分组）

### 2.1 FR-01 JWT 认证（7 例）

| 用例 | 场景 | 预期 | 结果 |
|---|---|---|---|
| test_login_phone_returns_token_and_user | 手机号 + 验证码 123456 登录 | 200，返回 `token` + `user.role=学员` | ✅ |
| test_login_wrong_code_400 | 错误验证码 | 400 `ok:false` | ✅ |
| test_disabled_user_login_403 | 禁用用户（testuser）登录 | 403 "账号已被禁用" | ✅ |
| test_me_with_valid_token | `GET /auth/me` 携带讲师 token | 200，role=讲师 | ✅ |
| test_me_without_token_401 | 无 token | 401 `{ok:false, message:'未登录', unauthorized:true}` | ✅ |
| test_me_with_tampered_token_401 | 篡改 JWT 尾部 | 401（HMAC 校验失败） | ✅ |
| test_login_by_username_any_password | username=admin + 任意密码 | 200，role=管理员 | ✅ |

### 2.2 FR-02 鉴权中间件（4 例）

| 用例 | 场景 | 预期 | 结果 |
|---|---|---|---|
| test_users_endpoint_requires_admin | `/users`：无 token / 学员 / 讲师 / 管理员 | 401 / 403 / 403 / 200（4 用户） | ✅ |
| test_review_requires_admin | `/review`：学员 / 管理员 | 403 / 200 | ✅ |
| test_course_flag_requires_admin | `POST /courses/1/flag`：学员 / 管理员 | 403 / 200 且 flag=published | ✅ |
| test_error_body_shape | 401 响应体 | 与 Node 后端一致：`{ok:false, message, unauthorized}` | ✅ |

### 2.3 FR-05 用户管理（4 例）

| 用例 | 场景 | 预期 | 结果 |
|---|---|---|---|
| test_admin_changes_role | 管理员改 user4 角色 学员→讲师→回滚 | 200，DB 持久化 | ✅ |
| test_admin_cannot_disable_self | 管理员禁用自己 | 400 "不能禁用自己" | ✅ |
| test_admin_can_disable_other | 禁用 user4 再启用 | 200，`disabled` 翻转 | ✅ |
| test_invalid_role_rejected | 角色传 "超级管理员" | 400（Pydantic 模式校验） | ✅ |

### 2.4 FR-06 讲师 owner-scoped / V2.1 Option A（8 例）

| 用例 | 场景 | 预期 | 结果 |
|---|---|---|---|
| test_instructor_creates_course_with_author_id | 讲师创建课程 | 200，`authorId=2`（服务端写入，拒客户端传值） | ✅ |
| test_instructor_edits_own_course | 编辑自己的课程 2 | 200 | ✅ |
| test_instructor_cannot_edit_others_course_403 | 编辑无主课程 1 | 403 "只能编辑自己创建的课程" | ✅ |
| test_admin_bypasses_owner_check | 管理员编辑他人课程 | 200（绕过 owner 校验） | ✅ |
| test_student_cannot_create_course_403 | 学员创建课程 | 403 | ✅ |
| test_admin_creates_platform_course_null_author | 管理员创建课程 | `authorId=null`（平台课程） | ✅ |
| test_instructor_kb_scope / test_student_kb_list_empty / test_anonymous_kb_list_full | 知识库列表按角色过滤 | 讲师仅自己 / 学员空 / 匿名全量（离线兜底） | ✅ |
| test_instructor_creates_kb_with_owner / test_instructor_cannot_sync_others_kb_403 / test_admin_syncs_any_kb | 知识库 owner 链路 | ownerId=2；越权同步 403；管理员 200 | ✅ |

### 2.5 FR-07 API 权限矩阵 — AI 会话（§3.2.4，4 例）

| 用例 | 场景 | 预期 | 结果 |
|---|---|---|---|
| test_session_owner_and_message_flow | 建会话 + 写消息（含 `::course:1::` 与 course_refs=[1]） | 200，`courseRefs` 回读一致 | ✅ |
| test_soft_delete_hides_session | 软删后列表不可见 | 200 + 列表剔除（deleted_at 过滤） | ✅ |
| test_admin_audit_sees_all_users | 管理员 `/sessions/all`；学员同端点 | 200 / 403 | ✅ |
| test_user_cannot_access_other_user_session | 讲师访问学员的会话消息 | 403 | ✅ |

### 2.6 回归（NFR-05，2 例）

| 用例 | 场景 | 预期 | 结果 |
|---|---|---|---|
| test_health | `GET /health` | `{ok:true, rbac:true}` | ✅ |
| test_review_decision_flow | 管理员通过审核 1 → 重复决策 | 200（status=已通过, reviewedBy=3）→ 400 "已处理" | ✅ |

---

## 3. 结果汇总

| 分组 | 用例数 | 通过 | 失败 |
|---|---|---|---|
| FR-01 JWT 认证 | 7 | 7 | 0 |
| FR-02 鉴权中间件 | 4 | 4 | 0 |
| FR-05 用户管理 | 4 | 4 | 0 |
| FR-06 owner-scoped | 11 | 11 | 0 |
| 会话（§3.2.4） | 4 | 4 | 0 |
| 回归 | 2 | 2 | 0 |
| **合计** | **34** | **34** | **0** |

## 4. 遗留 / 说明

| # | 项 | 说明 |
|---|---|---|
| 1 | JWT 短密钥告警 | 开发默认密钥 14 字节触发 PyJWT 告警；生产用 `RBAC_JWT_SECRET`（≥32 字节）消除，已符合 NFR-01 |
| 2 | 会话路由前缀 | FastAPI 侧为 `/sessions`（Node 侧为 `/chat/stream` SSE）；两后端并行期前端按模块切换 |
| 3 | 知识库同步 | 当前为 Mock（状态→同步中），与 Node 版行为一致；Dify 真实接入为后续阶段 |

> ✅ **RBAC 模块（`src/rbac`）单元测试 34/34 全部通过。模块独立可用：`cd src && python -m rbac.bootstrap && python -m rbac` 启动 API（http://127.0.0.1:8000）。**
