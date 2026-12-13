<script setup>
import { ref, computed, onMounted, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import { api } from '@/api'
import TrendChart from '@/components/TrendChart.vue'
import { LEVEL_BADGE, TYPE_BADGE } from '@/data/records'

const router = useRouter()
const auth = useAuthStore()

// 全部数据来自服务端：/exam/submissions（模考记录与概览）、/dashboard（趋势与能力）。
// 不再使用静态示例记录或本地快照回退；未登录/失败时显示空态与提示。
const subs = ref([])
const dash = ref({ trend: [], abilities: [], ability_tip: '' })
const loading = ref(true)
const loadError = ref('')
const emptyDash = () => ({ trend: [], abilities: [], ability_tip: '' })

// 库里 exam_level 为 CET6/CET4，页面统一显示 CET-6/CET-4
function displayLevel(v) {
  const s = String(v ?? '').toUpperCase().replace(/[-\s]/g, '')
  if (s === 'CET6') return 'CET-6'
  if (s === 'CET4') return 'CET-4'
  return String(v ?? '')
}

async function load() {
  if (!auth.isLogged) {
    subs.value = []
    dash.value = emptyDash()
    loading.value = false
    loadError.value = ''
    return
  }
  // 登录态刚恢复但 token 未同步完成时不发请求，避免旧 token 的 401 干扰
  if (!auth.hasToken) { loading.value = false; return }
  loading.value = true
  // 两个接口互不牵连：一个失败不影响另一个的数据展示
  const [sr, dr] = await Promise.allSettled([api.fetchMySubmissions(), api.fetchDashboard()])
  if (sr.status === 'fulfilled') {
    subs.value = sr.value?.list || []
    loadError.value = ''
  } else {
    subs.value = []
    loadError.value = sr.reason?.message || '未知错误'
  }
  if (dr.status === 'fulfilled' && dr.value) {
    dash.value = { trend: dr.value.trend || [], abilities: dr.value.abilities || [], ability_tip: dr.value.ability_tip || '' }
  } else {
    dash.value = emptyDash()
  }
  loading.value = false
}
onMounted(load)
watch([() => auth.isLogged, () => auth.token], load)

const tab = ref('rec')
const fStatus = ref('all')
const fLevel = ref('all')

// 成绩记录：全部来自服务端提交；分数变化按相邻两次提交计算
const records = computed(() => subs.value.map((s, i) => {
  const created = s.created_at ? new Date(s.created_at) : null
  const p = (n) => String(n).padStart(2, '0')
  const doneAt = created && !isNaN(created)
    ? `${created.getFullYear()}-${p(created.getMonth() + 1)}-${p(created.getDate())} ${p(created.getHours())}:${p(created.getMinutes())}`
    : ''
  const level = displayLevel(s.level)
  const prev = subs.value[i + 1] // 列表按时间倒序，下一条是更早一次
  return {
    id: s.id,
    key: `sub-${s.id}`,
    level,
    type: 'real',
    y: s.y, m: s.m, set: s.set,
    title: s.title || `${s.y} 年 ${s.m} 月 ${level} 真题第 ${s.set} 套`,
    doneAt,
    acc: `客观 ${Math.round(s.objective_score || 0)} · 主观 ${Math.round(s.subjective_score || 0)} · 用时 ${Math.round((s.duration_sec || 0) / 60)} 分钟`,
    status: 'done',
    score: Math.round(s.total_score || 0),
    total: 710,
    delta: prev ? Math.round((s.total_score || 0) - (prev.total_score || 0)) : null
  }
}))

const summary = computed(() => {
  const done = records.value.filter((r) => r.status === 'done')
  const best = done.length ? Math.max(...done.map((r) => r.score)) : 0
  const avg = done.length ? Math.round(done.reduce((a, r) => a + r.score, 0) / done.length) : 0
  const pass = done.filter((r) => r.score >= 425).length
  return { total: records.value.length, done: done.length, best, avg, pass }
})

const shown = computed(() =>
  records.value.filter((r) => (fStatus.value === 'all' || r.status === fStatus.value) && (fLevel.value === 'all' || r.level === fLevel.value))
)

const statusChips = computed(() => [
  { k: 'all', label: `全部 ${records.value.length}` },
  { k: 'done', label: `已完成 ${summary.value.done}` }
])

function goExam(r) {
  router.push({ path: '/exam', query: { mode: 'mock', level: r.level, y: r.y, m: r.m, set: r.set, paper: r.title } })
}
// 打开该次真实提交的成绩报告：review 模式并带上 submission id，ExamView 据此还原作答。
function goReport(r) {
  router.push({ path: '/exam', query: { mode: 'review', level: r.level, y: r.y, m: r.m, set: r.set, subId: r.id } })
}
</script>

<template>
  <div class="wrap">
    <div class="page-head">
      <h1>成绩分析</h1>
      <p>你做过的每一套试卷都在这里 · 按交卷时间倒序，回顾成绩、重做错题或查看趋势与能力分析</p>
    </div>

    <div class="tabs">
      <button :class="{ active: tab === 'rec' }" @click="tab = 'rec'">模考记录</button>
      <button :class="{ active: tab === 'trend' }" @click="tab = 'trend'">成绩趋势</button>
    </div>

    <div v-if="!auth.isLogged" class="card data-hint">登录后可查看真实模考记录、成绩趋势与能力分析。</div>
    <div v-else-if="loadError" class="card data-hint">真实数据加载失败：{{ loadError }}</div>
    <div v-if="loading" class="card empty-tip">加载中…</div>

    <!-- 记录 -->
    <div v-show="tab === 'rec'">
      <div class="summary">
        <div class="card sum"><div class="k">做过的试卷</div><div class="v">{{ summary.total }}<small> 套</small></div></div>
        <div class="card sum"><div class="k">已完成模考</div><div class="v">{{ summary.done }}<small> 套</small></div></div>
        <div class="card sum"><div class="k">平均分</div><div class="v" style="color: var(--primary-dark)">{{ summary.avg }}<small> / 710</small></div></div>
        <div class="card sum"><div class="k">最高分 / 过线</div><div class="v" style="color: var(--green)">{{ summary.best }}<small> · {{ summary.pass }}/{{ summary.done }}</small></div></div>
      </div>

      <div class="filter-bar">
        <button v-for="c in statusChips" :key="c.k" class="chip" :class="{ active: fStatus === c.k }" @click="fStatus = c.k">{{ c.label }}</button>
        <span class="sep"></span>
        <button class="chip" :class="{ active: fLevel === 'all' }" @click="fLevel = 'all'">不限级别</button>
        <button class="chip" :class="{ active: fLevel === 'CET-6' }" @click="fLevel = 'CET-6'">CET-6</button>
        <button class="chip" :class="{ active: fLevel === 'CET-4' }" @click="fLevel = 'CET-4'">CET-4</button>
      </div>

      <div v-if="!shown.length && !loading" class="card empty-tip">{{ auth.isLogged ? '暂无符合条件的记录，先去完成一套真题吧' : '登录后可查看你的真实模考记录' }}</div>

      <div v-for="r in shown" :key="r.key" class="card rec">
        <div class="rec-badge" :class="LEVEL_BADGE[r.level]?.cls">{{ LEVEL_BADGE[r.level]?.txt || r.level }}</div>
        <div class="info">
          <div class="title"><span :class="TYPE_BADGE[r.type]?.cls" style="margin-right: 8px">{{ TYPE_BADGE[r.type]?.txt || '真题' }}</span>{{ r.title }}</div>
          <div class="meta"><span>🕐 <b>{{ r.doneAt }}</b></span><span>{{ r.acc }}</span></div>
        </div>
        <div class="score-cell">
          <div class="s" :style="{ color: r.score >= 425 ? 'var(--primary-dark)' : 'var(--red)' }">{{ r.score }}<small>/{{ r.total }}</small></div>
          <div v-if="r.delta != null" class="lbl" :style="{ color: r.delta >= 0 ? 'var(--green)' : 'var(--red)' }">{{ r.delta >= 0 ? '▲ +' : '▼ ' }}{{ r.delta }}</div>
        </div>
        <div class="rec-acts">
          <button class="btn btn-o" @click="goReport(r)">成绩报告</button>
          <button class="btn btn-g" @click="goExam(r)">重做</button>
          <button class="btn btn-g" @click="router.push('/wrong')">看错题</button>
        </div>
      </div>
    </div>

    <!-- 趋势 -->
    <div v-show="tab === 'trend'">
      <div class="trend-grid">
        <div class="card trend-chart">
          <div class="cap">总分趋势（710 分制）</div>
          <TrendChart v-if="dash.trend.length" :points="dash.trend" :min="0" :max="710" />
          <div v-else class="chart-empty">暂无成绩记录，完成一次模考后这里会展示真实趋势。</div>
        </div>
        <div class="card radar-card">
          <div class="cap">各项能力得分率</div>
          <template v-for="a in dash.abilities" :key="a.name">
            <div class="progress-row"><span>{{ a.name }}</span><span>{{ a.pct }}%</span></div>
            <div class="bar" style="margin-bottom: 16px"><i :style="{ width: Math.max(0, Math.min(100, a.pct)) + '%', background: a.name === '听力理解' ? 'var(--red)' : 'var(--primary)' }"></i></div>
          </template>
          <div v-if="!dash.abilities.length" class="chart-empty">完成一次模考后生成能力分析。</div>
          <p class="tip">💡 {{ dash.ability_tip || '完成一次模考后，这里会按真实作答生成能力分析。' }}</p>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.chart-empty { padding: 28px 8px; text-align: center; font-size: 13px; color: var(--text-3); }
.summary { display: grid; grid-template-columns: repeat(4, 1fr); gap: 16px; margin-bottom: 18px; }
.sum { padding: 16px 20px; }
.data-hint { margin-bottom: 16px; padding: 10px 16px; font-size: 13px; color: var(--text-2); background: #eff6ff; border: 1px solid #bfdbfe; }
.sum .k { font-size: 13px; color: var(--text-2); }
.sum .v { font-size: 24px; font-weight: 700; margin-top: 2px; font-variant-numeric: tabular-nums; }
.sum .v small { font-size: 12px; color: var(--text-3); font-weight: 400; }
.rec { display: grid; grid-template-columns: 56px 1fr 150px 210px; gap: 16px; align-items: center; padding: 18px 22px; margin-bottom: 14px; }
.rec-badge { width: 52px; height: 52px; border-radius: 11px; display: flex; align-items: center; justify-content: center; font-weight: 700; font-size: 13px; }
.rec .info { min-width: 0; }
.rec .title { font-weight: 600; font-size: 15px; }
.rec .meta { font-size: 12px; color: var(--text-3); margin-top: 3px; display: flex; gap: 10px; flex-wrap: wrap; }
.rec .meta b { color: var(--text-2); font-weight: 500; }
.score-cell { text-align: center; }
.score-cell .s { font-size: 26px; font-weight: 800; line-height: 1.1; font-variant-numeric: tabular-nums; }
.score-cell .s small { font-size: 13px; color: var(--text-3); font-weight: 400; }
.score-cell .lbl { font-size: 12px; color: var(--text-3); margin-top: 2px; }
.prog-bar { height: 6px; background: #eef1f6; border-radius: 3px; overflow: hidden; max-width: 150px; margin: 4px auto 0; }
.prog-bar i { display: block; height: 100%; background: var(--amber); border-radius: 3px; }
.rec-acts { display: flex; gap: 8px; justify-content: flex-end; flex-wrap: wrap; }
.rec-acts .btn { padding: 7px 13px; font-size: 12.5px; }
.trend-grid { display: grid; grid-template-columns: 2fr 1fr; gap: 16px; align-items: start; }
.trend-chart { padding: 20px 24px; }
.trend-chart .cap { font-size: 13px; color: var(--text-2); margin-bottom: 8px; }
.radar-card { padding: 20px; }
.radar-card .cap { font-size: 13px; color: var(--text-2); margin-bottom: 14px; }
.progress-row { display: flex; justify-content: space-between; font-size: 13px; margin-bottom: 6px; }
.progress-row span:last-child { color: var(--text-2); font-variant-numeric: tabular-nums; }
.tip { font-size: 12px; color: var(--text-3); border-top: 1px dashed var(--border); padding-top: 12px; }
@media (max-width: 960px) {
  .summary { grid-template-columns: repeat(2, 1fr); }
  .rec { grid-template-columns: 48px 1fr; gap: 10px; }
  .score-cell, .rec-acts { grid-column: 1 / -1; }
  .score-cell { text-align: left; }
  .trend-grid { grid-template-columns: 1fr; }
}
</style>
