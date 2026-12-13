<script setup>
import { ref, computed, onMounted, onBeforeUnmount } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import { useToast } from '@/composables/useToast'

const auth = useAuthStore()
const route = useRoute()
const router = useRouter()
const { push } = useToast()
const menuOpen = ref(false)
const busy = ref(false)

const links = [
  { to: '/', label: '首页' },
  { to: '/papers', label: '真题模拟考' },
  { to: '/wrong', label: '错题本' },
  { to: '/analysis', label: '成绩分析' }
]

const phoneLabel = computed(() => auth.user?.phone || auth.user?.name || '我的账户')

const root = ref(null)
function toggleMenu() { menuOpen.value = !menuOpen.value }
function go(path) { menuOpen.value = false; router.push(path) }
function closeMenu() { menuOpen.value = false }

/*
 * 点击外部关闭：必须监听 document 并判断是否落在账户组件之外。
 * 旧写法把 closeMenu 挂在 <nav> 上，而 .auth-user 又 @click.stop，
 * 导致「导航栏以外的页面区域」点空白既不冒泡到 nav、也无全局兜底，菜单关不掉。
 * 用捕获阶段可在 RouterLink 完成跳转前就关掉，导航栏内点其它链接同样会关。
 */
function onDocClick(e) {
  const el = root.value
  if (el && !el.contains(e.target)) closeMenu()
}
function onKeydown(e) {
  if (e.key === 'Escape' && menuOpen.value) closeMenu()
}
// 登录态失效后收起账户菜单 / 退出确认框，避免下次登录时残留
function onAuthChanged() { menuOpen.value = false; showConfirm.value = false }
onMounted(() => {
  document.addEventListener('click', onDocClick, true)
  document.addEventListener('keydown', onKeydown)
  window.addEventListener('exam:auth-changed', onAuthChanged)
})
onBeforeUnmount(() => {
  document.removeEventListener('click', onDocClick, true)
  document.removeEventListener('keydown', onKeydown)
  window.removeEventListener('exam:auth-changed', onAuthChanged)
})

/* 二次确认：正在模考时退出会结束本场考试，必须让用户先知情 */
const showConfirm = ref(false)
const onExam = computed(() => route.path === '/exam')
const confirmDesc = '当前正在模考，退出会结束本场考试。答题进度已保存为草稿，重新登录后可继续作答。'

function askLogout() {
  menuOpen.value = false
  if (busy.value) return
  // 没在考试中就不打扰，直接退
  if (!onExam.value) return doLogout()
  showConfirm.value = true
}

async function doLogout() {
  showConfirm.value = false
  busy.value = true
  await auth.logout()
  busy.value = false
  push('已退出登录')
  // 受保护页面退出后留在原地没有意义
  if (route.meta?.requiresAuth) router.push('/')
}

function cancelConfirm() { showConfirm.value = false }
</script>

<template>
  <nav ref="root" class="site-nav">
    <div class="inner">
      <RouterLink class="logo" to="/"><span class="mark">CET</span>四六级模拟考场</RouterLink>
      <div class="nav-links">
        <RouterLink
          v-for="l in links" :key="l.to" :to="l.to"
          :class="{ active: route.path === l.to }"
        >{{ l.label }}</RouterLink>
      </div>
      <div class="user">
        <template v-if="auth.isLogged">
          <div class="auth-user" @click.stop>
            <button class="account-trigger" :class="{ open: menuOpen }" :aria-expanded="menuOpen ? 'true' : 'false'" aria-haspopup="menu" title="账户菜单" @click="toggleMenu">
              <span class="account-phone">{{ phoneLabel }}</span>
              <span class="account-caret" aria-hidden="true">▾</span>
            </button>
            <div class="auth-menu" :class="{ show: menuOpen }">
              <div class="menu-id"><b>{{ auth.user.name }}</b><span>已登录</span></div>
              <a @click="go('/analysis')">📊 我的模考记录</a>
              <a @click="go('/analysis')">📈 成绩趋势分析</a>
              <a @click="go('/papers')">📝 继续模考</a>
              <hr />
              <a class="quit" @click="askLogout">↩ 退出登录</a>
            </div>
          </div>
        </template>
        <button v-else class="btn btn-p auth-open" @click.stop="auth.openLogin(route.fullPath)">登录</button>
      </div>
    </div>
  </nav>

  <Teleport to="body">
    <Transition name="cf">
      <div v-if="showConfirm" class="cf-mask" @click.self="cancelConfirm">
        <div class="cf-box">
          <div class="cf-title">退出登录？</div>
          <p class="cf-desc">{{ confirmDesc }}</p>
          <div class="cf-acts">
            <button class="btn btn-g" @click="cancelConfirm">再想想</button>
            <button class="btn cf-ok" @click="doLogout">确认退出</button>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.auth-user { position: relative; display: flex; align-items: center; }
.account-trigger { display: flex; align-items: center; gap: 6px; border: 1px solid var(--border); background: #fff; color: var(--text-2); border-radius: 999px; padding: 5px 11px; font-size: 13.5px; font-variant-numeric: tabular-nums; cursor: pointer; transition: .15s; }
.account-trigger:hover { border-color: #bfdbfe; color: var(--primary-dark); background: var(--primary-light); }
.account-trigger.open { border-color: var(--primary); color: var(--primary-dark); background: var(--primary-light); }
.account-caret { font-size: 11px; line-height: 1; transition: transform .18s ease; }
.account-trigger.open .account-caret { transform: rotate(180deg); }
.auth-menu { position: absolute; top: 38px; right: 0; background: #fff; border: 1px solid var(--border); border-radius: 10px; box-shadow: 0 8px 28px rgba(16, 24, 40, .14); min-width: 176px; padding: 6px; display: none; z-index: 400; }
.auth-menu.show { display: block; }
.menu-id { display: flex; justify-content: space-between; align-items: center; gap: 10px; padding: 8px 12px 10px; margin-bottom: 4px; border-bottom: 1px solid var(--border); font-size: 13px; }
.menu-id b { font-weight: 600; color: var(--text); }
.menu-id span { font-size: 11px; color: var(--green); background: var(--green-light); border-radius: 999px; padding: 1px 8px; flex-shrink: 0; }
.auth-menu a { display: flex; align-items: center; gap: 9px; padding: 9px 12px; font-size: 13.5px; color: var(--text); border-radius: 7px; cursor: pointer; }
.auth-menu a:hover { background: var(--primary-light); }
.auth-menu hr { border: none; border-top: 1px solid var(--border); margin: 6px 0; }
.auth-menu .quit { color: var(--red); }
.auth-open { padding: 8px 18px; font-size: 14px; }

.cf-mask { position: fixed; inset: 0; background: rgba(15, 23, 42, .45); display: flex; align-items: center; justify-content: center; z-index: 520; padding: 20px; }
.cf-box { background: #fff; border-radius: 14px; max-width: 360px; width: 100%; padding: 24px; box-shadow: 0 20px 60px rgba(16, 24, 40, .28); }
.cf-title { font-size: 17px; font-weight: 700; }
.cf-desc { font-size: 13px; color: var(--text-2); margin: 8px 0 20px; line-height: 1.7; }
.cf-acts { display: flex; gap: 10px; justify-content: flex-end; }
.cf-acts .btn { padding: 9px 18px; font-size: 13.5px; }
.cf-ok { background: var(--red); color: #fff; }
.cf-ok:hover { background: #b91c1c; }
.cf-enter-active, .cf-leave-active { transition: opacity .18s ease; }
.cf-enter-from, .cf-leave-to { opacity: 0; }
</style>
