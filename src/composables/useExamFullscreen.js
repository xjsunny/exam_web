import { ref } from 'vue'

/**
 * 考试页全屏状态（模块级单例，ExamView 与 App.vue 共享）。
 *
 * 页面级沉浸式全屏：隐藏站点导航、控制条固定到视口顶部，保证任何情况下都生效；
 * 浏览器全屏（Fullscreen API）作为增强，只能由用户手势触发，失败时静默降级。
 */
const immersive = ref(false)
const browserFull = ref(false)
let bound = false

function syncBrowser() {
  browserFull.value = !!document.fullscreenElement
}

// 用户按 ESC 退出浏览器全屏时，同步退出沉浸式全屏，恢复导航栏
function onFullscreenChange() {
  syncBrowser()
  if (!browserFull.value) immersive.value = false
}

function bind() {
  // 全屏可能在组件挂载前（列表页点击时）就已生效，先同步真实状态
  syncBrowser()
  if (bound) return
  document.addEventListener('fullscreenchange', onFullscreenChange)
  bound = true
}

function unbind() {
  if (!bound) return
  document.removeEventListener('fullscreenchange', onFullscreenChange)
  bound = false
}

export function useExamFullscreen() {
  async function requestBrowser() {
    if (document.fullscreenElement) return
    try {
      const p = document.documentElement.requestFullscreen?.()
      if (p && typeof p.then === 'function') await p
    } catch {
      /* 浏览器不支持或拒绝：仅保留页面级沉浸式全屏 */
    }
    syncBrowser()
  }

  // 进入全屏。browser=true 时同时申请浏览器全屏（须在用户点击回调里调用）
  async function enter({ browser = false } = {}) {
    immersive.value = true
    if (browser) await requestBrowser()
  }

  // 退出全屏：恢复站点导航；若处于浏览器全屏也一并退出
  async function exit() {
    immersive.value = false
    if (document.fullscreenElement) {
      try {
        await document.exitFullscreen()
      } catch {
        /* 忽略：导航栏已恢复 */
      }
    }
    syncBrowser()
  }

  async function toggle({ browser = true } = {}) {
    if (immersive.value) await exit()
    else await enter({ browser })
  }

  return { immersive, browserFull, enter, exit, toggle, bind, unbind }
}
