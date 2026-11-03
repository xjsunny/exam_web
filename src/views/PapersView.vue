<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useExamStore } from '@/stores/exam'
import { api } from '@/api'
import { LEVELS, KINDS } from '@/data/papers'
import { RECORDS } from '@/data/records'

const router = useRouter()
const exam = useExamStore()

const level = ref('CET-6')
const curYear = ref('2025')
const sessions = ref([])

onMounted(async () => {
  sessions.value = await api.fetchSessions()
})

const years = computed(() => [...new Set(sessions.value.map((s) => s.y))].sort((a, b) => b - a))
const filtered = computed(() => sessions.value.filter((s) => curYear.value === 'all' || String(s.y) === curYear.value))
const groups = computed(() => {
  const g = {}
  filtered.value.forEach((s) => { (g[s.y] = g[s.y] || []).push(s) })
  return Object.keys(g).sort((a, b) => b - a).map((y) => ({ y, ms: g[y] }))
})
const totalSets = computed(() => filtered.value.reduce((a, s) => a + s.d.length, 0))

function stars(n) { return Array.from({ length: 5 }, (_, i) => i < n) }
function keyOf(s, set) { return `${level.value}-${s.y}-${s.m}-${set}` }
function status(s, set) {
  const k = keyOf(s, set)
  const sess = exam.getSession(k)
  if (sess && sess.submitted) return { tag: 'tag tag-green', txt: sess.score ? `已完成 · ${sess.score} 分` : '已完成', act: 'done' }
  if (sess) return { tag: 'tag tag-amber', txt: `进行中 ${sess.answered || 0}/57`, act: 'doing' }
  const rec = RECORDS.find((r) => r.level === level.value && r.y === s.y && r.m === s.m && r.set === set)
  if (rec && rec.status === 'done') return { tag: 'tag tag-green', txt: `已完成 · ${rec.score} 分`, act: 'done' }
  if (rec && rec.status === 'doing') return { tag: 'tag tag-amber', txt: rec.prog ? `进行中 ${rec.prog[0]}/${rec.prog[1]}` : '进行中', act: 'doing' }
  return { tag: 'tag tag-red', txt: '未练习', act: 'todo' }
}
function go(s, set, mode) {
  router.push({ path: '/exam', query: { mode, level: level.value, y: s.y, m: s.m, set } })
}
</script>

<template>
  <div class="wrap">
    <div class="bar">
      <div class="tabs">
        <button :class="{ active: level === 'CET-6' }" @click="level = 'CET-6'">CET-6 六级</button>
        <button :class="{ active: level === 'CET-4' }" @click="level = 'CET-4'">CET-4 四级</button>
      </div>
      <div class="hint">{{ level }} {{ LEVELS[level].name }} · {{ LEVELS[level].slot }} · 每年 6 月、12 月各一次 · 每场 3 套试卷（多卷制）</div>
    </div>

    <div class="paper2">
      <div class="card year-rail">
        <div class="rail-title">选择年份</div>
        <button class="yr" :class="{ active: curYear === 'all' }" @click="curYear = 'all'">全部年份<small>{{ sessions.length }} 场次</small></button>
        <button
          v-for="(y, i) in years" :key="y"
          class="yr" :class="{ active: curYear === String(y) }"
          @click="curYear = String(y)"
        >{{ y }} 年<small>{{ i === 0 ? '最近一次' : '6月 · 12月' }}</small></button>
        <div class="rail-note">📌 考试每年举行两次（6 月、12 月第三个周六），同日上午四级、下午六级；每场含 3 套试卷（多卷制）。听力音频与原文均按正式考试配置。</div>
      </div>

      <div>
        <div class="card list-bar">
          <span><b>{{ level }} {{ LEVELS[level].name }}</b> · 共 {{ filtered.length }} 个场次 / {{ totalSets }} 套试卷</span>
          <span class="lgd"><i class="dot d-todo"></i>未练习<i class="dot d-doing"></i>进行中<i class="dot d-done"></i>已完成</span>
        </div>

        <div v-if="!groups.length" class="card empty-tip">该年份暂无 {{ level }} 试卷</div>

        <div v-for="grp in groups" :key="grp.y" class="ygrp">
          <div class="ygrp-head">
            <span class="yg-year">{{ grp.y }} 年</span>
            <span class="yg-meta">{{ grp.ms.map((s) => `${s.m} 月场（${s.d.length} 套）`).join(' · ') }}</span>
          </div>

          <div v-for="s in grp.ms" :key="s.m" class="card session">
            <div class="session-head">
              <span class="lv" :class="LEVELS[level].cls">{{ level }}</span>
              <span class="y">{{ s.y }} 年 {{ s.m }} 月</span>
              <span :class="KINDS[s.kind].cls">{{ KINDS[s.kind].txt }}</span>
              <span class="slot">{{ LEVELS[level].slot }}</span>
              <span class="sm">考试日 {{ s.date }} · 每场 {{ s.d.length }} 套</span>
            </div>

            <div v-for="(dv, i) in s.d" :key="i" class="set-row">
              <span class="set-no">第 {{ i + 1 }} 套</span>
              <div class="set-main">
                <b>{{ s.y }} 年 {{ s.m }} 月{{ s.kind === 'mock' ? '考前预测卷' : s.kind === 'special' ? '加考真题' : '真题' }}第 {{ i + 1 }} 套 · {{ LEVELS[level].name }}全真模考</b>
                <div class="set-meta">
                  <i class="diff"><i v-for="(on, si) in stars(dv)" :key="si" :class="{ on }"></i></i>
                  <span>{{ Math.round(s.u[i] * LEVELS[level].multi).toLocaleString() }} 人练过</span>
                  <span>{{ s.n[i] }}</span>
                </div>
              </div>
              <span class="st-hide" :class="status(s, i + 1).tag">{{ status(s, i + 1).txt }}</span>
              <button
                v-if="status(s, i + 1).act === 'done'"
                class="btn btn-o" @click="router.push('/analysis')"
              >成绩报告</button>
              <button
                v-else-if="status(s, i + 1).act === 'doing'"
                class="btn btn-o" @click="go(s, i + 1, 'resume')"
              >继续作答</button>
              <button v-else class="btn btn-p" @click="go(s, i + 1, 'mock')">开始模考</button>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.wrap { padding-top: 0; }
.bar { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 12px; margin: 24px 0 18px; }
.bar .hint { font-size: 13px; color: var(--text-2); }
.paper2 { display: grid; grid-template-columns: 200px 1fr; gap: 16px; align-items: start; }
.year-rail { padding: 16px 12px; position: sticky; top: 76px; }
.rail-title { font-size: 12px; color: var(--text-3); padding: 0 10px 8px; }
.yr { display: flex; justify-content: space-between; align-items: center; width: 100%; border: none; background: transparent; text-align: left; font-size: 14px; color: var(--text-2); padding: 10px 12px; border-radius: 8px; margin-bottom: 2px; }
.yr small { font-size: 11px; color: var(--text-3); }
.yr.active { background: var(--primary-light); color: var(--primary-dark); font-weight: 600; }
.yr.active small { color: var(--primary); }
.rail-note { font-size: 11px; color: var(--text-3); border-top: 1px dashed var(--border); margin-top: 10px; padding: 10px 12px; line-height: 1.7; }
.list-bar { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 11px 16px; margin-bottom: 14px; font-size: 13px; color: var(--text-2); flex-wrap: wrap; }
.list-bar .lgd { display: flex; align-items: center; font-size: 12px; color: var(--text-3); }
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
  .rail-title, .rail-note { width: 100%; }
  .set-row { grid-template-columns: 52px 1fr 96px; gap: 8px; }
  .set-row .st-hide { display: none; }
  .set-row .btn { grid-column: 1 / -1; }
}
</style>
