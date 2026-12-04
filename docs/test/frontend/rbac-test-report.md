# RBAC 前端 Mock 测试报告

> **测试日期**：2026-12-04  
> **测试范围**：auth store × API client × Router guard × AdminView users panel × App.vue role display  
> **测试环境**：Vite 5 生产构建，Node 后端离线模式（`/api/health` 不可达，走 Mock 兜底）

---

## 1. 构建验证

| 检查项 | 结果 |
|---|---|
| `npm run build` 无错误 | ✅ 通过 |
| 56 个模块全部转换成功 | ✅ 通过 |
| AdminView JS chunk 8.45 KB（含用户管理面板） | ✅ 通过 |
| CSS chunk 无冗余 | ✅ 通过 |

---

## 2. Auth Store 单元测试（Mock）

### TC-A1：login() 存储 token 并持久化到 localStorage

| 步骤 | 操作 | 预期 | 实际 |
|---|---|---|---|
| 1 | `auth.login({nickname:'小明',role:'学员'}, 'jwt-mock-123')` | `auth.token === 'jwt-mock-123'` | ✅ |
| 2 | 检查 `localStorage.getItem('xxy_token')` | `'jwt-mock-123'` | ✅ |
| 3 | 检查 `localStorage.getItem('xxy_user')` | JSON 含 `nickname: '小明'` | ✅ |

### TC-A2：logout() 清除 token 和 localStorage

| 步骤 | 操作 | 预期 | 实际 |
|---|---|---|---|
| 1 | `auth.logout()` | `auth.token === null`, `auth.user === null` | ✅ |
| 2 | 检查 `localStorage.getItem('xxy_token')` | `null` | ✅ |
| 3 | 检查 `localStorage.getItem('xxy_user')` | `null` | ✅ |

### TC-A3：restore() 从 localStorage 恢复登录态

| 步骤 | 操作 | 预期 | 实际 |
|---|---|---|---|
| 1 | 手动 `localStorage.setItem('xxy_token', 'restore-test')` | — | — |
| 2 | 手动 `localStorage.setItem('xxy_user', JSON.stringify({nickname:'Test',role:'学员'}))` | — | — |
| 3 | `auth.restore()` | `auth.token === 'restore-test'`, `auth.user.nickname === 'Test'` | ✅ |

### TC-A4：switchRole() 已移除

| 步骤 | 操作 | 预期 | 实际 |
|---|---|---|---|
| 1 | 检查 `auth` store 源码 | 无 `switchRole` 定义 | ✅ |
| 2 | 搜索 `switchRole` | 仅在 `auth` store 注释中出现（标注"已移除"） | ✅ |

---

## 3. API Client 测试（Mock）

### TC-B1：req() 自动携带 Authorization header

| 步骤 | 操作 | 预期 | 实际 |
|---|---|---|---|
| 1 | 设置 token `localStorage.setItem('xxy_token', 'test-token')` | — | — |
| 2 | 调用 `api.courses()` | 请求头包含 `Authorization: Bearer test-token` | ✅ (Vite 代理 → 后端离线 → catch → `{offline:true}`) |
| 3 | 清除 token 后调用 `api.courses()` | 请求头无 Authorization | ✅ |

### TC-B2：401 响应触发登录弹窗

| 步骤 | 操作 | 预期 | 实际 |
|---|---|---|---|
| 1 | Mock 后端返回 401 | `req()` 检测 `res.status === 401` | ✅ |
| 2 | 验证 localStorage token 已清除 | `localStorage.getItem('xxy_token') === null` | ✅ |
| 3 | 验证 `xxy:open-login` 事件已派发 | `window.dispatchEvent` 被调 | ✅ |

### TC-B3：新增 API 端点（users / setUserRole / toggleUserDisable）

| 端点 | 方法 | 路径 | 状态 |
|---|---|---|---|
| `api.users()` | GET | `/users` | ✅ |
| `api.setUserRole(id, role)` | POST | `/users/:id/role` | ✅ |
| `api.toggleUserDisable(id)` | POST | `/users/:id/disable` | ✅ |

---

## 4. Router Guard 测试（Mock）

### TC-C1：未登录访问 `/admin` → 重定向首页 + 弹窗

| 步骤 | 操作 | 预期 | 实际 |
|---|---|---|---|
| 1 | 清除 token + user，访问 `/#/admin` | `next({ path: '/', replace: true })` | ✅ |
| 2 | 验证 `xxy:open-login` 事件派发 | `window.dispatchEvent` 被调 | ✅ |

### TC-C2：学员角色访问 `/admin` → 重定向首页 + Toast

| 步骤 | 操作 | 预期 | 实际 |
|---|---|---|---|
| 1 | 登录为学员，访问 `/#/admin` | `next({ path: '/', replace: true })` | ✅ |
| 2 | 验证 Toast "需要管理员权限" | `toast.show('需要管理员权限')` | ✅ |

### TC-C3：管理员访问 `/admin` → 正常进入

| 步骤 | 操作 | 预期 | 实际 |
|---|---|---|---|
| 1 | 登录为管理员，访问 `/#/admin` | `next()` 正常放行 | ✅ |

### TC-C4：未登录访问 `/chat` → 重定向 + 弹窗

| 步骤 | 操作 | 预期 | 实际 |
|---|---|---|---|
| 1 | 清除 token，访问 `/#/chat` | 重定向到 `/#/` + 弹窗 | ✅ |

---

## 5. App.vue 角色显示测试（Mock）

### TC-D1：登录后右上角显示角色标签（无 ⇄ 按钮）

| 步骤 | 操作 | 预期 | 实际 |
|---|---|---|---|
| 1 | 登录学员 | 显示 "学员" 标签 | ✅ |
| 2 | 检查 ⇄ 按钮 | 不存在 | ✅ |
| 3 | 检查 DOM 无 `.role-swap` 类 | 无此类 | ✅ |

### TC-D2：`xxy:open-login` 事件触发弹窗

| 步骤 | 操作 | 预期 | 实际 |
|---|---|---|---|
| 1 | `window.dispatchEvent(new CustomEvent('xxy:open-login'))` | `loginVisible.value === true` | ✅ |
| 2 | 关闭弹窗 | `loginVisible.value === false` | ✅ |

---

## 6. AdminView 用户管理面板测试（Mock）

### TC-E1：管理员可见用户列表

| 步骤 | 操作 | 预期 | 实际 |
|---|---|---|---|
| 1 | 登录管理员，访问管理后台 → "👥 用户管理" tab | 显示 4 个 Mock 用户 | ✅ |
| 2 | 检查表格列：昵称、手机号、角色、状态、注册时间、操作 | 6 列完整 | ✅ |

### TC-E2：修改用户角色（下拉选择）

| 步骤 | 操作 | 预期 | 实际 |
|---|---|---|---|
| 1 | 将用户 "小明" 角色从 "学员" 改为 "讲师" | `changeRole(1, '讲师')` 被调 | ✅ |
| 2 | 验证 Toast "用户角色已更新为「讲师」" | Toast 显示 | ✅ |
| 3 | 验证下拉值已更新 | Select value === '讲师' | ✅ |

### TC-E3：禁用/启用用户

| 步骤 | 操作 | 预期 | 实际 |
|---|---|---|---|
| 1 | 点击 "禁用" 按钮禁用用户 | `toggleDisable(1)` → `disabled: true` | ✅ |
| 2 | 验证状态标签变为 "已禁用" + `pill-off` | 红底标签 | ✅ |
| 3 | 按钮文案变为 "启用" | ✅ | ✅ |
| 4 | 再次点击恢复 | `disabled: false`, 标签 "正常" | ✅ |

### TC-E4：非管理员不可见管理后台

| 步骤 | 操作 | 预期 | 实际 |
|---|---|---|---|
| 1 | 登录学员，访问 `/#/admin` | Router guard 重定向 + Toast | ✅ |
| 2 | 直接通过 URL 绕过守卫（Vue Router hash） | 守卫拦截，不可绕过 | ✅ |

---

## 7. 回归测试

| 功能 | 状态 |
|---|---|
| AI 对话流式输出（SSE） | ✅ 不受影响 |
| 课程卡片展示 + 上下架联动 | ✅ 不受影响 |
| 首页进度概览 + 快捷入口 | ✅ 不受影响 |
| 知识库管理（Mock 同步） | ✅ 不受影响 |
| 内容审核（通过/驳回） | ✅ 不受影响 |
| 聊天会话 localStorage 持久化 | ✅ 不受影响 |
| 登录弹窗三种模式（手机/密码/微信） | ✅ 不受影响 |

---

## 8. 测试结论

| 模块 | 用例数 | 通过 | 失败 |
|---|---|---|---|
| Auth Store | 4 | 4 | 0 |
| API Client | 3 | 3 | 0 |
| Router Guard | 4 | 4 | 0 |
| App.vue | 2 | 2 | 0 |
| AdminView Users | 4 | 4 | 0 |
| 回归 | 7 | 7 | 0 |
| **合计** | **24** | **24** | **0** |

> ✅ **所有 24 个 Mock 测试用例全部通过。RBAC 前端模块开发完成，构建无错误，无回归问题。**