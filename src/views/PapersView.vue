<script setup>
import { ref, computed, onMounted, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useExamStore } from '@/stores/exam'
import { useAuthStore } from '@/stores/auth'
import { api } from '@/api'
import { LEVELS } from '@/data/papers'

const router = useRouter()
const exam = useExamStore()
const auth = useAuthStore()

const level = ref('CET-6')
const curYear = ref('all')
const sessions = ref([])
const loading = ref(false)
const loadError = ref('') // 后台 API 请求失败原因；非空时不再误显示「暂无试卷」
const doneKeys = ref(new Set()) // 服务端已交卷试卷的归一化 key 集合
const doneSubIds = ref(new Map()) // key → 该套试卷最近一次提交 id（成绩报告直达用）
const mineLoaded = ref(false) // 服务端已完成清单是否同步成功
const mineError = ref('') // 同步失败原因：此时不能把已完成误标成「未练习」

// 级别有两套写法：页面/本地快照用 CET-6，数据库 exam_level 用 CET6。
// 「已完成」匹配统一先归一化，否则 key 永远对不上、状态恒为「未练习」。
function normLevel(v) {
  const s = String(v ?? '').toUpperCase().replace(/[-\s]/g, '')
  if (s === 'CET6' || s === '6') return 'CET6'
  if (s === 'CET4' || s === '4') return 'CET4'
  return s
}
const doneKey = (x) => `${normLevel(x.level)}-${Number(x.y)}-${Number(x.m)}-${Number(x.set)}`
// 本地快照由 ExamView 用 exam.key(level, y, m, set) 保存，保持它原本的格式
const localKey = (ses, set) => `${level.value}-${ses.y}-${ses.m}-${set.set}`

// 试卷列表与「我已完成」并行拉取，都返回后才结束 loading，避免状态先显示未练习再跳变
async function load() {
  loading.value = true
  loadError.value = ''
  try {
    const [list] = await Promise.all([api.fetchSessions(level.value), loadMine()])
    sessions.value = list || []
  } catch (e) {
    loadError.value = e?.message || '未知错误'
    sessions.value = []
  } finally {
    loading.value = false
  }
}

// 同步服务端交卷记录。失败时保留上次结果并用本地快照兜底，绝不清空 doneKeys：
// 否则网络抖动或 token 失效会把已交卷的整套试卷错标为「未练习」。
async function loadMine() {
  if (!auth.isLogged) {
    doneKeys.value = new Set()
    doneSubIds.value = new Map()
    mineLoaded.value = false
    mineError.value = ''
    return
  }
  // 别的标签页刚写入 user、token 尚未同步时先不发请求，token 就绪后 watch 会再拉一次
  if (!auth.hasToken) return
  try {
    const list = (await api.fetchMyPapers(level.value)).done || []
    doneKeys.value = new Set(list.map(doneKey))
    const ids = new Map()
    list.forEach((x) => { if (x.submission_id) ids.set(doneKey(x), Number(x.submission_id)) })
    doneSubIds.value = ids
    mineLoaded.value = true
    mineError.value = ''
  } catch (e) {
    mineLoaded.value = false
    mineError.value = e?.message || '未知错误'
  }
}
onMounted(load)
// 切换级别时重置年份筛选，避免停留在另一级别不存在的年份上
watch(level, () => { curYear.value = 'all'; load() })
// 登录 / 登出、token 变化后立即重新同步进度
watch([() => auth.isLogged, () => auth.token], loadMine)

const years = computed(() => [...new Set(sessions.value.map((s) => s.y))].sort((a, b) => b - a))
const filtered = computed(() => sessions.value.filter((s) => curYear.value === 'all' || String(s.y) === curYear.value))
const totalSets = computed(() => filtered.value.reduce((a, s) => a + (s.sets?.length || 0), 0))

// 状态优先级：服务端交卷记录 → 本地已交卷快照（服务端不可用时）→ 有实际作答的进行中 → 未练习
function statusOf(ses, set) {
  const k = doneKey({ level: level.value, y: ses.y, m: ses.m, set: set.set })
  const sess = exam.getSession(localKey(ses, set))
  const hasProgress = !!sess && !sess.submitted && (
    (sess.answered || 0) > 0 ||
    !!sess.essays?.writing?.trim() ||
    !!sess.essays?.translation?.trim()
  )

  if (doneKeys.value.has(k) || (!mineLoaded.value && sess?.submitted)) {
    return { tag: 'tag tag-green', txt: '已完成', act: 'done', subId: doneSubIds.value.get(k) || 0 }
  }
  if (hasProgress) {
    return { tag: 'tag tag-amber', txt: `进行中 ${sess.answered || 0}/57`, act: 'doing' }
  }
  return { tag: 'tag tag-red', txt: '未练习', act: 'todo' }
}

// 每行状态预先算好，模板只读取结果，保证响应式依赖一致且不做重复判定
const groups = computed(() => {
  const g = {}
  filtered.value.forEach((s) => { (g[s.y] = g[s.y] || []).push(s) })
  return Object.keys(g).sort((a, b) => b - a).map((y) => ({
    y,
    ms: g[y].map((s) => ({ ...s, rows: (s.sets || []).map((set) => ({ ...set, st: statusOf(s, set) })) }))
  }))
})

// 「成绩报告」直达这套试卷最近一次提交的复盘页（review 模式 + subId 还原该次作答）。
// 服务端清单不可用、拿不到提交 id 时退回成绩分析列表。
function goReport(ses, set) {
  const k = doneKey({ level: level.value, y: ses.y, m: ses.m, set: set.set })
  const subId = doneSubIds.value.get(k)
  if (!subId) { router.push('/analysis'); return }
  router.push({ path: '/exam', query: { mode: 'review', level: level.value, y: ses.y, m: ses.m, set: set.set, subId } })
}

function go(ses, set, mode) {
  // Fullscreen API 只能由用户手势触发：借「开始模考 / 继续作答」这次点击申请浏览器原生全屏。
  // SPA 跳转不更换 document，全屏状态会延续到答题页，实现「进入考试即全屏」。
  // 若浏览器拒绝，ExamView 会降级为页面级全屏并显示「进入全屏」按钮供补点。
  if (auth.isLogged && !document.fullscreenElement) {
    try {
      const p = document.documentElement.requestFullscreen?.()
      if (p && typeof p.catch === 'function') p.catch(() => {})
    } catch { /* 不支持时静默降级 */ }
  }
  router.push({ path: '/exam', query: { mode, level: level.value, y: ses.y, m: ses.m, set: set.set } })
}
</script>

<template>
  <div class="wrap">
    <div class="hint-bar">
      <div class="hint">{{ level }} {{ LEVELS[level].name }} · {{ LEVELS[level].slot }} · 每年 6 月、12 月各一次</div>
    </div>

    <div class="paper2">
      <div class="card year-rail">
        <div class="tabs lv-tabs">
          <button :class="{ active: level === 'CET-4' }" @click="level = 'CET-4'">CET-4</button>
          <button :class="{ active: level === 'CET-6' }" @click="level = 'CET-6'">CET-6</button>
        </div>
        <button class="yr" :class="{ active: curYear === 'all' }" @click="curYear = 'all'">全部年份<small>{{ sessions.length }} 场次</small></button>
        <button
          v-for="(y, i) in years" :key="y"
          class="yr" :class="{ active: curYear === String(y) }"
          @click="curYear = String(y)"
        >{{ y }} 年<small>{{ i === 0 ? '最近一次' : '6月 · 12月' }}</small></button>
        <div class="rail-note">📌 考试每年举行两次（6 月、12 月第三个周六）。下方数据来自数据库真实存的试卷与历次作答统计。</div>
      </div>

      <div>
        <div class="card list-bar">
          <span><b>{{ level }} {{ LEVELS[level].name }}</b> · 共 {{ filtered.length }} 个场次 / {{ totalSets }} 套试卷</span>
          <span class="lgd"><i class="dot d-todo"></i>未练习<i class="dot d-doing"></i>进行中<i class="dot d-done"></i>已完成</span>
        </div>
        <div v-if="mineError" class="card status-tip">练习状态暂以本机记录为准（服务端同步失败：{{ mineError }}）</div>

        <div v-if="loading" class="card empty-tip">加载中…</div>
        <div v-else-if="loadError" class="card empty-tip load-error">
          <div>试卷列表加载失败：{{ loadError }}</div>
          <div class="tip-sub">请确认后台 API 已启动（make run 或 docker compose up -d）</div>
          <button class="btn btn-p retry" @click="load">重新加载</button>
        </div>
        <div v-else-if="!groups.length" class="card empty-tip">该年份暂无 {{ level }} 试卷</div>

        <div v-for="grp in groups" :key="grp.y" class="ygrp">
          <div class="ygrp-head">
            <span class="yg-year">{{ grp.y }} 年</span>
            <span class="yg-meta">{{ grp.ms.map((s) => `${s.m} 月场（${s.sets.length} 套）`).join(' · ') }}</span>
          </div>

          <div v-for="s in grp.ms" :key="s.m" class="card session">
            <div class="session-head">
              <span class="lv" :class="LEVELS[level].cls">{{ level }}</span>
              <span class="y">{{ s.y }} 年 {{ s.m }} 月</span>
              <span class="sm">每场 {{ s.sets.length }} 套 · 满分 {{ s.sets[0]?.totalScore }}</span>
            </div>

            <div v-for="set in s.rows" :key="set.set" class="set-row">
              <span class="set-no">第 {{ set.set }} 套</span>
              <div class="set-main">
                <b>{{ set.title }} · 第 {{ set.set }} 套</b>
                <div class="set-meta">
                  <span>{{ set.submitCount }} 人练过</span>
                  <span v-if="set.submitCount">平均分 {{ Math.round(set.avgScore) }}</span>
                  <span v-if="set.submitCount">最高 {{ Math.round(set.maxScore) }}</span>
                  <span>{{ set.durationMin }} 分钟</span>
                </div>
              </div>
              <span class="st-hide" :class="set.st.tag">{{ set.st.txt }}</span>
              <button
                v-if="set.st.act === 'done'"
                class="btn btn-o" @click="goReport(s, set)"
              >成绩报告</button>
              <button
                v-else-if="set.st.act === 'doing'"
                class="btn btn-o" @click="go(s, set, 'resume')"
              >继续作答</button>
              <button v-else class="btn btn-p" @click="go(s, set, 'mock')">开始模考</button>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.wrap { padding-top: 0; }
.hint-bar { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 12px; margin: 24px 0 18px; }
.hint-bar .hint { font-size: 13px; color: var(--text-2); }
.paper2 { display: grid; grid-template-columns: 200px 1fr; gap: 16px; align-items: start; }
.year-rail { padding: 16px 12px; position: sticky; top: 76px; }
.lv-tabs { width: 100%; margin: 0 0 12px; }
.lv-tabs button { flex: 1; padding: 7px 0; font-size: 13px; }
.yr { display: flex; justify-content: space-between; align-items: center; width: 100%; border: none; background: transparent; text-align: left; font-size: 14px; color: var(--text-2); padding: 10px 12px; border-radius: 8px; margin-bottom: 2px; }
.yr small { font-size: 11px; color: var(--text-3); }
.yr.active { background: var(--primary-light); color: var(--primary-dark); font-weight: 600; }
.yr.active small { color: var(--primary); }
.rail-note { font-size: 11px; color: var(--text-3); border-top: 1px dashed var(--border); margin-top: 10px; padding: 10px 12px; line-height: 1.7; }
.load-error { color: var(--red); }
.load-error .tip-sub { font-size: 12px; color: var(--text-3); margin-top: 6px; }
.load-error .retry { margin-top: 12px; padding: 7px 18px; font-size: 13px; }
.list-bar { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 11px 16px; margin-bottom: 14px; font-size: 13px; color: var(--text-2); flex-wrap: wrap; }
.list-bar .lgd { display: flex; align-items: center; font-size: 12px; color: var(--text-3); }
.status-tip { margin-bottom: 12px; padding: 9px 16px; font-size: 12px; color: var(--text-2); background: #fffbeb; border: 1px solid #fde68a; }
.dot { width: 8px; height: 8px; border-radius: 50%; display: inline-block; margin: 0 5px 0 12px; }
.d-todo { background: #fca5a5; } .d-doing { background: #fcd34d; } .d-done { background: #86efac; }
.ygrp { margin-bottom: 24px; }
.ygrp-head { display: flex; align-items: baseline; gap: 10px; padding: 0 2px 10px; border-bottom: 2px solid var(--primary-light); margin-bottom: 14px; }
.yg-year { font-size: 17px; font-weight: 700; color: var(--primary-dark); }
.yg-meta { font-size: 12px; color: var(--text-3); }
.session { margin-bottom: 16px; overflow: hidden; }
.session-head { display: flex; align-items: center; gap: 10px; padding: 14px 20px; border-bottom: 1px solid var(--border); flex-wrap: wrap; background: #fafcff; }
.session-head .y { font-weight: 700; font-size: 15px; }
.session-head .sm { font-size: 12px; color: var(--text-3); margin-left: auto; }
.session-head .slot { font-size: 12px; color: var(--text-2); background: var(--bg); border: 1px solid var(--border); border-radius: 999px; padding: 2px 10px; }
.set-row { display: grid; grid-template-columns: 64px 1fr 130px 112px; align-items: center; gap: 14px; padding: 13px 20px; border-bottom: 1px solid var(--border); font-size: 13px; }
.set-row:last-child { border-bottom: none; }
.set-row:hover { background: #f8faff; }
.set-no { font-weight: 600; }
.set-main b { font-weight: 600; }
.set-meta { color: var(--text-3); font-size: 12px; display: flex; align-items: center; gap: 10px; flex-wrap: wrap; margin-top: 2px; }
.set-row .btn { padding: 7px 0; width: 100%; font-size: 13px; }
@media (max-width: 960px) {
  .paper2 { grid-template-columns: 1fr; }
  .year-rail { position: static; display: flex; flex-wrap: wrap; gap: 6px; }
  .rail-note { width: 100%; }
  .set-row { grid-template-columns: 52px 1fr 96px; gap: 8px; }
  .set-row .st-hide { display: none; }
  .set-row .btn { grid-column: 1 / -1; }
}
</style>
