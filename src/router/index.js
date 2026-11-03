import { createRouter, createWebHistory } from 'vue-router'
import { useAuthStore } from '@/stores/auth'

const routes = [
  { path: '/', name: 'home', component: () => import('@/views/HomeView.vue'), meta: { title: '首页' } },
  { path: '/papers', name: 'papers', component: () => import('@/views/PapersView.vue'), meta: { title: '真题模拟考' } },
  {
    path: '/exam',
    name: 'exam',
    component: () => import('@/views/ExamView.vue'),
    meta: { title: '模拟考试答题', requiresAuth: true }
  },
  { path: '/analysis', name: 'analysis', component: () => import('@/views/AnalysisView.vue'), meta: { title: '成绩分析' } },
  { path: '/wrong', name: 'wrong', component: () => import('@/views/WrongBookView.vue'), meta: { title: '错题本' } },
  { path: '/:pathMatch(.*)*', redirect: '/' }
]

const router = createRouter({
  history: createWebHistory(),
  routes,
  scrollBehavior: () => ({ top: 0 })
})

router.afterEach((to) => {
  document.title = (to.meta.title ? to.meta.title + ' · ' : '') + '四六级模拟考场'
})

// 答题页需登录：未登录则弹出登录框并在登录成功后回跳原目标
router.beforeEach((to, from) => {
  if (to.meta.requiresAuth) {
    const auth = useAuthStore()
    if (!auth.isLogged) {
      auth.openLogin(to.fullPath)
      // 站内跳转：中止本次导航、停留在当前页并弹登录；直接刷新进入：回首页
      return from.name ? false : { path: '/' }
    }
  }
})

export default router
