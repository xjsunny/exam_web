<script setup>
import { ref, computed } from 'vue'
import { useRouter } from 'vue-router'
import { useExamStore } from '@/stores/exam'
import { useToast } from '@/composables/useToast'
import TrendChart from '@/components/TrendChart.vue'
import { RECORDS, LEVEL_BADGE, TYPE_BADGE } from '@/data/records'
import { DASHBOARD as D } from '@/data/dashboard'

const router = useRouter()
const exam = useExamStore()
const { push } = useToast()

const tab = ref('rec')
const fStatus = ref('all')
const fLevel = ref('all')

function fmt(s) { s = Math.max(0, s); const p = (n) => String(n).padStart(2, '0'); return `${p((s / 3600) | 0)}:${p(((s % 3600) / 60) | 0)}:${p(s % 60)}` }

// 以静态记录为基础，合并本地 exam store 的进行中/已交卷快照
const records = computed(() => {
  const list = RECORDS.map((r) => ({ ...r, key: exam.key(r.level, r.y, r.m, r.set) }))
  Object.entries(exam.sessions).forEach(([k, s]) => {
    const hit = list.find((r) => r.key === k)
    if (hit) {
      if (s.submitted) { hit.status = 'done'; if (s.score) hit.score = s.score }
      else if (s.answered) { hit.status = 'doing'; hit.prog = [s.answered, 57]; hit.remain = s.remaining }
    } else if (s.submitted) {
      const [lv, y, m, set] = k.split('-')
      list.unshift({ level: lv, type: 'real', y: +y, m: +m, set: +set, title: `${y} 年 ${m} 月 ${lv} 真题第 ${set} 套`, doneAt: '刚刚 · 本次模考', status: 'done', score: s.score, total: 710, delta: null, acc: '本场完成', key: k })
    }
  })
  return list
})

const summary = computed(() => {
  const done = records.value.filter((r) => r.status === 'done')
  const doing = records.value.filter((r) => r.status === 'doing')
  const best = done.length ? Math.max(...done.map((r) => r.score)) : 0
  const avg = done.length ? (done.reduce((a, r) => a + r.score, 0) / done.length) | 0 : 0
  const pass = done.filter((r) => r.score >= 425).length
  return { total: records.value.length, done: done.length, doing: doing.length, best, avg, pass }
})

const shown = computed(() =>
  records.value.filter((r) => (fStatus.value === 'all' || r.status === fStatus.value) && (fLevel.value === 'all' || r.level === fLevel.value))
)

const statusChips = computed(() => [
  { k: 'all', label: `全部 ${records.value.length}` },
  { k: 'doing', label: `进行中 ${summary.value.doing}` },
  { k: 'done', label: `已完成 ${summary.value.done}` }
])

function goExam(r, mode) {
  router.push({ path: '/exam', query: { mode, level: r.level, y: r.y, m: r.m, set: r.set, paper: r.title } })
}
</script>

<template>
  <div class="wrap">
    <div class="page-head">
      <h1>成绩分析</h1>
      <p>你做过的每一套试卷都在这里 · 按做题时间倒序，回顾成绩、重做错题或继续未完成场次</p>
    </div>

    <div class="tabs">
      <button :class="{ active: tab === 'rec' }" @click="tab = 'rec'">模考记录</button>
      <button :class="{ active: tab === 'trend' }" @click="tab = 'trend'">成绩趋势</button>
    </div>

    <!-- 记录 -->
    <div v-show="tab === 'rec'">
      <div class="summary">
        <div class="card sum"><div class="k">做过的试卷</div><div class="v">{{ summary.total }}<small> 套</small></div></div>
        <div class="card sum"><div class="k">已完成 / 进行中</div><div class="v">{{ summary.done }}<small> · {{ summary.doing }}</small></div></div>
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

      <div v-if="!shown.length" class="card empty-tip">没有符合条件的记录</div>

      <div v-for="r in shown" :key="r.key" class="card rec">
        <div class="rec-badge" :class="LEVEL_BADGE[r.level].cls">{{ LEVEL_BADGE[r.level].txt }}</div>
        <div class="info">
          <div class="title"><span :class="TYPE_BADGE[r.type].cls" style="margin-right: 8px">{{ TYPE_BADGE[r.type].txt }}</span>{{ r.title }}</div>
          <div class="meta"><span>🕐 <b>{{ r.doneAt }}</b></span><span>{{ r.acc }}</span></div>
        </div>
        <div v-if="r.status === 'doing'" class="score-cell">
          <div class="s" style="font-size: 18px; color: var(--amber)">{{ r.prog[0] }}/{{ r.prog[1] }}</div>
          <div class="lbl">已作答</div>
          <div class="prog-bar"><i :style="{ width: Math.round((r.prog[0] / r.prog[1]) * 100) + '%' }"></i></div>
        </div>
        <div v-else class="score-cell">
          <div class="s" :style="{ color: r.score >= 425 ? 'var(--primary-dark)' : 'var(--red)' }">{{ r.score }}<small>/{{ r.total }}</small></div>
          <div v-if="r.delta != null" class="lbl" :style="{ color: r.delta >= 0 ? 'var(--green)' : 'var(--red)' }">{{ r.delta >= 0 ? '▲ +' : '▼ ' }}{{ r.delta }}</div>
        </div>
        <div class="rec-acts">
          <template v-if="r.status === 'doing'">
            <button class="btn btn-p" @click="goExam(r, 'resume')">继续作答 · 剩 {{ fmt(r.remain) }}</button>
            <button class="btn btn-g" @click="goExam(r, 'mock')">重做</button>
          </template>
          <template v-else>
            <button class="btn btn-o" @click="push('打开成绩报告：' + r.title)">成绩报告</button>
            <button class="btn btn-g" @click="goExam(r, 'mock')">重做</button>
            <button class="btn btn-g" @click="router.push('/wrong')">看错题</button>
          </template>
        </div>
      </div>
    </div>

    <!-- 趋势 -->
    <div v-show="tab === 'trend'">
      <div class="trend-grid">
        <div class="card trend-chart">
          <div class="cap">总分趋势（CET-6 · 710 分制）</div>
          <TrendChart :points="D.trend" />
        </div>
        <div class="card radar-card">
          <div class="cap">各项能力得分率</div>
          <template v-for="a in D.abilities" :key="a.name">
            <div class="progress-row"><span>{{ a.name }}</span><span>{{ a.pct }}%</span></div>
            <div class="bar" style="margin-bottom: 16px"><i :style="{ width: a.pct + '%', background: a.name === '听力理解' ? 'var(--red)' : 'var(--primary)' }"></i></div>
          </template>
          <p class="tip">💡 {{ D.abilityTip }}</p>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.summary { display: grid; grid-template-columns: repeat(4, 1fr); gap: 16px; margin-bottom: 18px; }
.sum { padding: 16px 20px; }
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
