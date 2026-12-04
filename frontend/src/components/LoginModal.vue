<script setup>
import { ref, computed, watch } from 'vue'
import { api } from '@/api'
import { useAuthStore } from '@/store/auth'
import { useToast } from '@/utils/toast'

const props = defineProps({ modelValue: Boolean })
const emit = defineEmits(['update:modelValue'])

const auth = useAuthStore()
const toast = useToast()

const mode = ref('phone') // phone | pwd | wx
const phone = ref('')
const code = ref('')
const acc = ref('')
const pwd = ref('')
const busy = ref(false)

const title = computed(() => (auth.isLogin ? '切换账号' : '欢迎使用学研汇'))

watch(() => props.modelValue, (v) => {
  if (v) {
    code.value = ''
  }
})

function close() {
  emit('update:modelValue', false)
}

async function doPhone() {
  if (busy.value) return
  busy.value = true
  const data = await api.login({ phone: phone.value || '13800000000', code: code.value })
  if (data.offline) {
    if (code.value !== '123456') {
      toast.show('验证码不正确（演示固定为 123456）')
      busy.value = false
      return
    }
    auth.login({ phone: phone.value || '138****0000', role: '学员' }, 'mock-jwt-token')
  } else if (data.ok) {
    auth.login(data.user, data.token)
  } else {
    toast.show(data.message || '登录失败')
    busy.value = false
    return
  }
  toast.show('登录成功，当前角色：' + auth.user.role)
  close()
}

async function doPwd() {
  if (!acc.value || !pwd.value) {
    toast.show('请输入账号和密码')
    return
  }
  busy.value = true
  const data = await api.login({ username: acc.value, password: pwd.value })
  if (data.offline || data.ok) {
    const user = data.user || { username: acc.value, nickname: acc.value, role: '学员' }
    auth.login(user, data.token || 'mock-jwt-token')
  } else {
    toast.show(data.message || '登录失败')
    busy.value = false
    return
  }
  toast.show('登录成功，当前角色：' + auth.user.role)
  close()
}

async function doWx() {
  toast.show('演示：微信扫码登录')
  await new Promise((r) => setTimeout(r, 400))
  const data = await api.login({ wechat: true })
  if (data.offline || data.ok) {
    const user = data.user || { nickname: '微信用户', role: '学员' }
    auth.login(user, data.token || 'mock-jwt-token')
  }
  toast.show('微信扫码登录成功')
  close()
}

function sendCode() {
  toast.show('验证码已发送（演示：123456）')
}
</script>

<template>
  <Teleport to="body">
    <div v-if="modelValue" class="modal-mask" @click.self="close">
      <div class="modal">
        <button class="modal-close" @click="close">✕</button>
        <h2>{{ title }}</h2>

        <!-- 1.1 注册/登录：手机验证码 / 账号密码；1.2 微信扫码 -->
        <div class="login-tabs">
          <button class="login-tab" :class="{ active: mode === 'phone' }" @click="mode = 'phone'">手机验证码</button>
          <button class="login-tab" :class="{ active: mode === 'pwd' }" @click="mode = 'pwd'">账号密码</button>
          <button class="login-tab" :class="{ active: mode === 'wx' }" @click="mode = 'wx'">微信扫码</button>
        </div>

        <div v-if="mode === 'phone'" class="login-pane">
          <label>手机号</label>
          <input v-model="phone" placeholder="11 位手机号" />
          <label>验证码</label>
          <div class="code-row">
            <input v-model="code" placeholder="6 位验证码" />
            <button class="btn-ghost small" @click="sendCode">获取验证码</button>
          </div>
          <button class="btn-primary" :disabled="busy" @click="doPhone">登 录</button>
          <p class="sub center">演示提示：验证码输入 <b>123456</b> 即可</p>
        </div>

        <div v-else-if="mode === 'pwd'" class="login-pane">
          <label>账号</label>
          <input v-model="acc" placeholder="用户名 / 邮箱" />
          <label>密码</label>
          <input v-model="pwd" type="password" placeholder="密码" />
          <button class="btn-primary" :disabled="busy" @click="doPwd">登 录</button>
        </div>

        <div v-else class="login-pane">
          <div class="wx-qrcode">📱<br /><small>（示意二维码）</small></div>
          <p class="sub center">请使用微信「扫一扫」登录</p>
          <button class="btn-ghost block" @click="doWx">模拟扫码成功</button>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.modal-mask {
  position: fixed; inset: 0; z-index: 100;
  background: rgba(20, 24, 35, .45); backdrop-filter: blur(4px);
  display: flex; align-items: center; justify-content: center;
}
.modal {
  background: #fff; border-radius: 20px; width: 360px; max-width: 92vw;
  padding: 26px; position: relative; box-shadow: 0 30px 80px rgba(0,0,0,.3);
  animation: rise .2s;
}
@keyframes rise { from { opacity: 0; transform: translateY(14px); } }
.modal-close { position: absolute; top: 14px; right: 16px; border: none; background: none; cursor: pointer; color: var(--muted); font-size: 14px; }
.modal h2 { font-size: 19px; margin-bottom: 16px; }
.login-tabs { display: flex; gap: 6px; margin-bottom: 16px; }
.login-tab {
  flex: 1; border: 1px solid var(--line); background: #fff; border-radius: 9px;
  padding: 8px; font-size: 12.5px; cursor: pointer; font-weight: 700; color: var(--muted);
}
.login-tab.active { background: #eef2ff; border-color: var(--brand); color: var(--brand); }
.login-pane label { display: block; font-size: 12.5px; color: var(--muted); margin: 10px 0 5px; font-weight: 600; }
.login-pane input {
  width: 100%; border: 1px solid var(--line); border-radius: 10px;
  padding: 11px 12px; font-size: 14px; outline: none; background: #fafbfe;
}
.login-pane input:focus { border-color: var(--brand); }
.code-row { display: flex; gap: 8px; }
.code-row input { flex: 1; }
.btn-ghost.block { width: 100%; margin-top: 12px; }
.wx-qrcode {
  width: 150px; height: 150px; margin: 18px auto; border: 1px dashed var(--line);
  border-radius: 14px; display: grid; place-items: center; font-size: 44px;
  background: repeating-conic-gradient(#f4f6fb 0% 25%, #fff 0% 50%) 0 0 / 18px 18px;
  text-align: center; line-height: 1.5;
}
.wx-qrcode small { font-size: 11px; color: var(--muted); }
.center { text-align: center; }
</style>
