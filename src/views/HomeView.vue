<script setup>
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import TrendChart from '@/components/TrendChart.vue'
import { DASHBOARD as D } from '@/data/dashboard'

const router = useRouter()
const data = ref(D)
onMounted(() => { data.value = D })

const start = () => router.push('/papers')
const goExam = (level) => router.push({ path: '/exam', query: { mode: 'mock', level } })
</script>

<template>
  <div class="wrap">
    <!-- Hero -->
    <div class="hero">
      <div>
        <h1>{{ data.countdown.title }}</h1>
        <p>每年 6 月、12 月各举行一次。使用历年真题与全真模拟卷，按正式考试时间与流程演练，逐步接近 425 分及格线。</p>
        <div class="hero-cta"><button class="start" @click="start">开始模拟考试 →</button></div>
      </div>
      <div class="cd"><b>{{ data.countdown.slot }}</b><span>{{ data.countdown.slotNote }}</span></div>
    </div>

    <!-- 统计 -->
    <div class="grid stat-cards">
      <div v-for="s in data.stats" :key="s.k" class="card stat">
        <div class="k">{{ s.k }}</div>
        <div class="v" :style="s.color ? { color: s.color } : {}">{{ s.v }}<small>{{ s.unit }}</small></div>
      </div>
    </div>

    <div class="grid split">
      <div>
        <div class="sec-title">最近模拟成绩趋势</div>
        <div class="card" style="padding: 20px 24px">
          <TrendChart :points="data.trend" />
        </div>

        <div class="sec-title" style="margin-top: 28px">推荐练习</div>
        <div class="card" style="overflow: hidden">
          <div v-for="r in data.recommend" :key="r.name" class="exam-item">
            <div class="exam-badge" :class="r.cls">{{ r.badge }}</div>
            <div class="info">
              <div class="name">{{ r.name }}</div>
              <div class="meta">{{ r.meta }}</div>
            </div>
            <span class="tag" :class="r.tagCls.split(' ')[1]">{{ r.tag }}</span>
            <button class="btn" :class="r.btnCls.split(' ')[1]" style="margin-left: 12px; padding: 8px 16px; font-size: 13px" @click="goExam(r.badge === 'C4' ? 'CET-4' : 'CET-6')">{{ r.btn }}</button>
          </div>
        </div>
      </div>

      <div>
        <div class="sec-title">各项能力得分率</div>
        <div class="card radar-card">
          <template v-for="a in data.abilities" :key="a.name">
            <div class="progress-row"><span>{{ a.name }}</span><span>{{ a.pct }}%</span></div>
            <div class="bar" style="margin-bottom: 16px"><i :style="{ width: a.pct + '%' }"></i></div>
          </template>
          <p class="tip">💡 {{ data.abilityTip }}</p>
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
          <tr v-for="s in data.schedule" :key="s.tag">
            <td><span :class="s.tagCls" :style="s.tagStyle ? s.tagStyle : {}">{{ s.tag }}</span></td>
            <td>{{ s.time }}</td>
            <td>{{ s.seq }}</td>
            <td>{{ s.score }}</td>
          </tr>
        </tbody>
      </table>
      <div class="time-block">
        <div v-for="w in data.weights" :key="w.name" class="tb">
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
.hero .cd { background: rgba(255, 255, 255, .55); border: 1px solid rgba(255, 255, 255, .9); border-radius: 10px; padding: 14px 22px; text-align: center; color: #1e40af; }
.hero .cd b { font-size: 26px; display: block; font-variant-numeric: tabular-nums; }
.hero .cd span { font-size: 12px; color: #475569; }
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
