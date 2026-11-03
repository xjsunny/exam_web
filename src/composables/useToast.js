import { reactive, ref } from 'vue'

const toasts = reactive([])
let seq = 0

export function useToast() {
  function push(msg, duration = 2400) {
    const id = ++seq
    toasts.push({ id, msg })
    setTimeout(() => {
      const i = toasts.findIndex((t) => t.id === id)
      if (i > -1) toasts.splice(i, 1)
    }, duration)
  }
  const visible = ref(toasts)
  return { toasts: visible, push }
}
