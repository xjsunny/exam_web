<script setup>
import { onMounted, onBeforeUnmount, ref, computed, watch } from 'vue'
import { useRouter } from 'vue-router'
import TrendChart from '@/components/TrendChart.vue'
import { useAuthStore } from '@/stores/auth'
import { api } from '@/api'
import { EXAM, DASHBOARD as EXAM_INFO } from '@/data/dashboard'

const router = useRouter()
const auth = useAuthStore()

// 真实数据为空时的占位：不再显示示例数字
const emptyDashboard = () => ({
  stats: { completed: 0, latest_score: 0, delta: 0, wrong_count: 0 },
  trend: [], abilities: [], ability_tip: ''
})
const data = ref(emptyDashboard())
const dashError = ref('')
const recommend = ref([])
const recError = ref('')
const now = ref(new Date())
let timer = null

// 统计 / 趋势 / 能力得分率全部来自后端 /dashboard。
// 失败时保留上一次成功数据，避免网络抖动把已有统计清成「0 套」；401 明确提示登录过期。
async function loadDashboard() {
  if (!auth.isLogged || !auth.hasToken) {
    if (!auth.isLogged) { data.value = emptyDashboard(); dashError.value = '' }
    else dashError.value = '登录已过期，请重新登录后再查看真实数据'
    return
  }
  try {
    const d = await api.fetchDashboard()
    data.value = {
      stats: d.stats || emptyDashboard().stats,
      trend: d.trend || [],
      abilities: d.abilities || [],
      ability_tip: d.ability_tip || ''
    }
    dashError.value = ''
  } catch (e) {
    dashError.value = e?.status === 401
      ? '登录已过期，请重新登录后再查看真实数据'
      : `真实数据加载失败：${e?.message || '未知错误'}`
  }
}

// 推荐练习来自真实试卷库，已完成标记来自本人交卷记录
async function loadRecommend() {
  try {
    const [s6, s4] = await Promise.all([
      api.fetchSessions('CET-6').catch(() => []),
      api.fetchSessions('CET-4').catch(() => [])
    ])
    let done = new Set()
    if (auth.isLogged) {
      try {
        const d = await api.fetchMyPapers()
        done = new Set((d.done || []).map((x) => `${String(x.level).replace('-', '')}-${x.y}-${x.m}-${x.set}`))
      } catch { /* 登录态失效：按未练习展示 */ }
    }
    const items = []
    for (const [lv, list] of [['CET-6', s6 || []], ['CET-4', s4 || []]]) {
      for (const ses of list) {
        for (const set of ses.sets || []) {
          const k = `${lv.replace('-', '')}-${ses.y}-${ses.m}-${set.set}`
          const finished = done.has(k)
          items.push({
            level: lv, y: ses.y, m: ses.m, set: set.set, finished,
            badge: lv === 'CET-6' ? 'C6' : 'C4',
            cls: lv === 'CET-6' ? 'badge-6' : 'badge-4',
            name: `${ses.y} 年 ${ses.m} 月 ${lv} 真题（第 ${set.set} 套）`,
            meta: `全真计时 ${set.durationMin} 分钟 · 满分 ${set.totalScore} · 已有 ${set.submitCount} 人练习`,
            tag: finished ? '已完成' : '未练习',
            tagCls: finished ? 'tag tag-green' : 'tag tag-red',
            btn: finished ? '再练一次' : '开始',
            btnCls: finished ? 'btn btn-o' : 'btn btn-p'
          })
        }
      }
    }
    // 未练习优先，再按年月倒序，最多 3 条
    items.sort((a, b) => (Number(a.finished) - Number(b.finished)) || (b.y - a.y) || (b.m - a.m) || (a.set - b.set))
    recommend.value = items.slice(0, 3)
    recError.value = ''
  } catch (e) {
    recommend.value = []
    recError.value = e?.message || '未知错误'
  }
}

function refresh() { loadDashboard(); loadRecommend() }
function onVisible() { if (!document.hidden) refresh() }
function onDataChanged() { refresh() }
let storageTimer = null
function onStorage(e) {
  if (!['exam_auth_user', 'exam_auth_token', 'exam_data_version'].includes(e.key)) return
  // 登录会连写 token / user 两个 key，合并成一次刷新，避免用尚未同步的旧 token 发请求
  clearTimeout(storageTimer)
  storageTimer = setTimeout(refresh, 60)
}
onMounted(() => {
  now.value = new Date()
  // 每分钟刷新一次，跨零点停留时倒计时也会自动更新
  timer = setInterval(() => { now.value = new Date() }, 60 * 1000)
  refresh()
  // 交卷/登录可能发生在别的标签页，或首页一直停留不重新挂载：
  // 切回页面、窗口聚焦、数据变更事件、登录态变化都重新拉取真实数据
  document.addEventListener('visibilitychange', onVisible)
  window.addEventListener('focus', onVisible)
  window.addEventListener('exam:data-changed', onDataChanged)
  window.addEventListener('storage', onStorage)
})
onBeforeUnmount(() => {
  clearInterval(timer)
  clearTimeout(storageTimer)
  document.removeEventListener('visibilitychange', onVisible)
  window.removeEventListener('focus', onVisible)
  window.removeEventListener('exam:data-changed', onDataChanged)
  window.removeEventListener('storage', onStorage)
})
// 登录 / 登出、token 变化后重新拉取本人数据
watch([() => auth.isLogged, () => auth.token], refresh)

// 按系统时间动态计算距考试日的自然日天数（按当天 0 点比较，不受时分影响）
const daysLeft = computed(() => {
  const [y, m, d] = EXAM.date.split('-').map(Number)
  const target = new Date(y, m - 1, d)
  const today = new Date(now.value.getFullYear(), now.value.getMonth(), now.value.getDate())
  return Math.round((target - today) / 86400000)
})
const countdownTitle = computed(() => {
  const n = daysLeft.value
  if (n > 0) return `距离 ${EXAM.label}还有 ${n} 天`
  if (n === 0) return `${EXAM.label}就在今天，稳住心态，正常发挥！`
  return `${EXAM.label}已结束，继续练习，下一场冲高分`
})
const examDateText = computed(() => {
  const [y, m, d] = EXAM.date.split('-').map(Number)
  return `${y} 年 ${m} 月 ${d} 日`
})

const statsCards = computed(() => {
  const s = data.value.stats || {}
  const n = s.completed || 0
  const delta = s.delta || 0
  return [
    { k: '已完成模拟', v: String(n), unit: ' 套' },
    { k: '最近成绩', v: n ? String(Math.round(s.latest_score)) : '—', unit: n ? ' / 710' : '', color: 'var(--primary)' },
    { k: '距上次提升', v: n > 1 ? `${delta >= 0 ? '+' : ''}${Math.round(delta)}` : '—', unit: n > 1 ? ' 分' : '', color: n > 1 ? (delta < 0 ? 'var(--amber)' : 'var(--green)') : '' },
    { k: '待复习错题', v: String(s.wrong_count || 0), unit: ' 题', color: 'var(--amber)' }
  ]
})
const abilityTip = computed(() => data.value.ability_tip || '完成一次模考后，这里会按真实作答生成能力分析。')

const start = () => router.push('/papers')
const goPaper = (r) => router.push({ path: '/exam', query: { mode: 'mock', level: r.level, y: r.y, m: r.m, set: r.set } })
</script>

<template>
  <div class="wrap">
    <!-- Hero -->
    <div class="hero">
      <div>
        <h1>{{ countdownTitle }}</h1>
        <p>一套真题，一分底气；一道错题，一层阶梯。循正式时序全真演练，把弱项磨成强项——越过 425 的门槛，向 600+ 从容进发。</p>
        <div class="hero-cta"><button class="start" @click="start">开始模拟考试 →</button></div>
      </div>
      <div class="cd">
        <div class="cd-date">{{ examDateText }} · 笔试时段</div>
        <div v-for="s in EXAM.slots" :key="s.level" class="cd-slot">
          <span class="cd-lv">{{ s.level }} {{ s.name }}<small>{{ s.period }}</small></span>
          <b>{{ s.time }}</b>
        </div>
      </div>
    </div>

    <!-- 统计 -->
    <div v-if="!auth.isLogged || dashError" class="card data-hint">
      <span>{{ !auth.isLogged ? '登录后可查看你的真实练习数据（已完成套数、成绩趋势、错题与能力分析）。' : dashError }}</span>
      <button
        v-if="!auth.isLogged || dashError.includes('登录已过期')"
        class="btn btn-p" @click="auth.openLogin('/')"
      >去登录</button>
    </div>
    <div class="grid stat-cards">
      <div v-for="s in statsCards" :key="s.k" class="card stat">
        <div class="k">{{ s.k }}</div>
        <div class="v" :style="s.color ? { color: s.color } : {}">{{ s.v }}<small>{{ s.unit }}</small></div>
      </div>
    </div>

    <div class="grid split">
      <div>
        <div class="sec-title">最近模拟成绩趋势</div>
        <div class="card" style="padding: 20px 24px">
          <TrendChart v-if="data.trend.length" :points="data.trend" :min="0" :max="710" />
          <div v-else class="chart-empty">暂无成绩记录，完成一次模考后这里会展示真实趋势。</div>
        </div>

        <div class="sec-title" style="margin-top: 28px">推荐练习</div>
        <div class="card" style="overflow: hidden">
          <div v-for="r in recommend" :key="`${r.level}-${r.y}-${r.m}-${r.set}`" class="exam-item">
            <div class="exam-badge" :class="r.cls">{{ r.badge }}</div>
            <div class="info">
              <div class="name">{{ r.name }}</div>
              <div class="meta">{{ r.meta }}</div>
            </div>
            <span class="tag" :class="r.tagCls">{{ r.tag }}</span>
            <button class="btn" :class="r.btnCls" style="margin-left: 12px; padding: 8px 16px; font-size: 13px" @click="goPaper(r)">{{ r.btn }}</button>
          </div>
          <div v-if="!recommend.length" class="chart-empty">{{ recError ? '试卷列表加载失败：' + recError : '暂无可推荐的试卷' }}</div>
        </div>
      </div>

      <div>
        <div class="sec-title">各项能力得分率</div>
        <div class="card radar-card">
          <template v-for="a in data.abilities" :key="a.name">
            <div class="progress-row"><span>{{ a.name }}</span><span>{{ a.pct }}%</span></div>
            <div class="bar" style="margin-bottom: 16px"><i :style="{ width: Math.max(0, Math.min(100, a.pct)) + '%' }"></i></div>
          </template>
          <div v-if="!data.abilities.length" class="chart-empty">完成一次模考后生成能力分析。</div>
          <p class="tip">💡 {{ abilityTip }}</p>
        </div>
      </div>
    </div>

    <!-- 考试说明 -->
    <div class="card schedule">
      <div class="sec-title">考试说明 · 一年两次</div>
      <table class="sch-table">
        <thead>
          <tr><th>场次</th><th>时间</th><th>科目顺序与时长</th><th>总分 / 常报及格线</th></tr>
        </thead>
        <tbody>
          <tr v-for="s in EXAM_INFO.schedule" :key="s.tag">
            <td><span :class="s.tagCls" :style="s.tagStyle ? s.tagStyle : {}">{{ s.tag }}</span></td>
            <td>{{ s.time }}</td>
            <td>{{ s.seq }}</td>
            <td>{{ s.score }}</td>
          </tr>
        </tbody>
      </table>
      <div class="time-block">
        <div v-for="w in EXAM_INFO.weights" :key="w.name" class="tb">
          <b>{{ w.name }}</b><span>{{ w.pct }}</span><em>{{ w.score }}</em>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.grid { display: grid; gap: 16px; }
.hero { background: linear-gradient(135deg, #93c5fd, #bfdbfe); border-radius: 14px; color: #1e3a8a; padding: 36px 40px; display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 20px; }
.hero h1 { font-size: 26px; font-weight: 700; margin-bottom: 8px; color: #1e3a8a; }
.hero p { font-size: 14px; color: #334155; max-width: 520px; }
.hero-cta { margin-top: 18px; }
.hero .start { background: #fff; color: var(--primary-dark); font-weight: 600; font-size: 15px; border: none; border-radius: 9px; padding: 13px 28px; box-shadow: 0 2px 8px rgba(30, 64, 175, .15); }
.hero .cd { background: rgba(255, 255, 255, .55); border: 1px solid rgba(255, 255, 255, .9); border-radius: 10px; padding: 14px 20px; color: #1e40af; min-width: 250px; }
.hero .cd-date { font-size: 12px; color: #475569; margin-bottom: 8px; }
.hero .cd-slot { display: flex; align-items: center; justify-content: space-between; gap: 18px; padding: 6px 0; }
.hero .cd-slot + .cd-slot { border-top: 1px solid rgba(255, 255, 255, .85); }
.hero .cd-lv { font-size: 13px; color: #475569; }
.hero .cd-lv small { margin-left: 6px; font-size: 11px; color: #64748b; }
.hero .cd-slot b { font-size: 20px; font-variant-numeric: tabular-nums; white-space: nowrap; }
.data-hint { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-top: 20px; padding: 10px 16px; font-size: 13px; color: var(--text-2); background: #eff6ff; border: 1px solid #bfdbfe; }
.data-hint .btn { padding: 6px 14px; font-size: 12px; white-space: nowrap; }
.chart-empty { padding: 28px 8px; text-align: center; font-size: 13px; color: var(--text-3); }
.stat-cards { grid-template-columns: repeat(4, 1fr); margin-top: 20px; }
.stat { padding: 18px 20px; }
.stat .k { font-size: 13px; color: var(--text-2); }
.stat .v { font-size: 24px; font-weight: 700; margin-top: 4px; font-variant-numeric: tabular-nums; }
.stat .v small { font-size: 12px; color: var(--text-3); font-weight: 400; }
.split { grid-template-columns: 2fr 1fr; margin-top: 24px; align-items: start; }
.exam-item { display: flex; align-items: center; gap: 16px; padding: 16px 20px; border-bottom: 1px solid var(--border); }
.exam-item:last-child { border-bottom: none; }
.exam-badge { width: 48px; height: 48px; border-radius: 10px; display: flex; align-items: center; justify-content: center; font-weight: 700; font-size: 14px; flex-shrink: 0; }
.badge-4 { background: var(--primary-light); color: var(--primary); }
.badge-6 { background: #f5f3ff; color: #7c3aed; }
.exam-item .info { flex: 1; min-width: 0; }
.exam-item .name { font-weight: 600; font-size: 15px; }
.exam-item .meta { font-size: 12px; color: var(--text-3); margin-top: 2px; }
.radar-card { padding: 20px; }
.progress-row { display: flex; justify-content: space-between; font-size: 13px; margin-bottom: 6px; }
.progress-row span:last-child { color: var(--text-2); font-variant-numeric: tabular-nums; }
.tip { font-size: 12px; color: var(--text-3); border-top: 1px dashed var(--border); padding-top: 12px; }
.schedule { margin-top: 24px; padding: 22px 24px; }
.sch-table { width: 100%; border-collapse: collapse; font-size: 14px; }
.sch-table th { text-align: left; color: var(--text-2); font-weight: 500; font-size: 13px; padding: 10px 16px; border-bottom: 1px solid var(--border); }
.sch-table td { padding: 12px 16px; border-bottom: 1px solid var(--border); }
.sch-table tr:last-child td { border-bottom: none; }
.time-block { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin-top: 16px; }
.tb { background: var(--primary-light); border-radius: 8px; padding: 12px; text-align: center; }
.tb b { display: block; font-size: 15px; color: var(--primary-dark); }
.tb span { font-size: 12px; color: var(--text-2); }
.tb em { font-style: normal; font-size: 11px; color: var(--text-3); display: block; margin-top: 2px; }
@media (max-width: 960px) {
  .stat-cards { grid-template-columns: repeat(2, 1fr); }
  .split { grid-template-columns: 1fr; }
  .time-block { grid-template-columns: repeat(2, 1fr); }
}
</style>
