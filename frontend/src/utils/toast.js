import { ref } from 'vue'

const visible = ref(false)
const text = ref('')
let timer = null

/** 全局 toast 组合式函数 */
export function useToast() {
  function show(msg) {
    text.value = String(msg)
    visible.value = true
    clearTimeout(timer)
    timer = setTimeout(() => (visible.value = false), 2600)
  }
  return { visible, text, show }
}
