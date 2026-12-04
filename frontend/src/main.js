import { createApp } from 'vue'
import { createPinia } from 'pinia'
import App from './App.vue'
import router from './router/index.js'
import { useAuthStore } from './store/auth.js'
import './assets/main.css'

const app = createApp(App)
app.use(createPinia())

// V2 RBAC：启动时从 localStorage 恢复登录态
const auth = useAuthStore()
auth.restore()

app.use(router)
app.mount('#app')