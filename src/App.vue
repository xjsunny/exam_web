<script setup>
import { onMounted, onBeforeUnmount } from 'vue'
import SiteNav from '@/components/SiteNav.vue'
import AuthDialog from '@/components/AuthDialog.vue'
import ToastHost from '@/components/ToastHost.vue'
import { useExamFullscreen } from '@/composables/useExamFullscreen'
import { useAuthStore } from '@/stores/auth'
import { api } from '@/api'

// 考试页全屏时隐藏站点导航，让答题页占满整个视口
const { immersive } = useExamFullscreen()
const auth = useAuthStore()

// 全局校验登录态：应用启动、窗口重新聚焦、切回标签页各检查一次。
// 后端返回 401 时 request.js 会广播失效事件并清本地，右上角随即变回未登录态。
let lastCheck = 0
async function verifySession() {
  if (!auth.isLogged || !auth.hasToken) return
  const now = Date.now()
  if (now - lastCheck < 5000) return
  lastCheck = now
  try {
    await api.fetchMyPapers()
  } catch { /* 401 已在请求层统一处理 */ }
}
function onVisible() { if (!document.hidden) verifySession() }
onMounted(() => {
  verifySession()
  window.addEventListener('focus', onVisible)
  document.addEventListener('visibilitychange', onVisible)
})
onBeforeUnmount(() => {
  window.removeEventListener('focus', onVisible)
  document.removeEventListener('visibilitychange', onVisible)
})
</script>

<template>
  <!-- SiteNav 是多根节点组件（nav + Teleport），v-show 对 fragment 根不生效，这里必须用 v-if -->
  <SiteNav v-if="!immersive" />
  <main>
    <RouterView v-slot="{ Component }">
      <Transition name="fade" mode="out-in">
        <component :is="Component" />
      </Transition>
    </RouterView>
  </main>
  <AuthDialog />
  <ToastHost />
</template>

<style scoped>
.fade-enter-active, .fade-leave-active { transition: opacity .18s ease; }
.fade-enter-from, .fade-leave-to { opacity: 0; }
</style>
