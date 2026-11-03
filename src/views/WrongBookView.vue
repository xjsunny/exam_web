<script setup>
import { ref, computed } from 'vue'
import { useRouter } from 'vue-router'
import { useToast } from '@/composables/useToast'
import { WRONG_SUMMARY, WRONG_FILTERS, WRONG_BOOK, REVIEW_PLAN } from '@/data/wrongBook'

const router = useRouter()
const { push } = useToast()

const filter = ref('all')
const mastered = ref(new Set())
const items = ref(WRONG_BOOK)

const shown = computed(() =>
  items.value.filter((w) => (filter.value === 'all' || w.part === filter.value) && !mastered.value.has(w.id))
)
const counts = computed(() => ({
  total: WRONG_SUMMARY.total,
  toReview: WRONG_SUMMARY.toReview - mastered.value.size,
  mastered: WRONG_SUMMARY.mastered + mastered.value.size
}))

function setFilter(k) { filter.value = k }
function master(id) {
  mastered.value = new Set([...mastered.value, id])
  push('已标记为掌握，将按遗忘曲线抽查')
}
function redo() { router.push({ path: '/exam', query: { mode: 'mock', level: 'CET-6' } }) }
function startReview() { router.push({ path: '/exam', query: { mode: 'resume', level: 'CET-6' } }) }
</script>

<template>
  <div class="wrap">
    <div class="head">
      <div>
        <h1>错题本</h1>
        <p>共 {{ counts.total }} 道错题 · 待复习 {{ counts.toReview }} · 已掌握 {{ counts.mastered }} · 按遗忘曲线自动安排复习</p>
      </div>
      <div class="head-acts">
        <button class="btn btn-g" @click="push('已加入批量重做队列（演示）')">批量重做</button>
        <button class="btn btn-p" @click="startReview">开始今日复习（{{ REVIEW_PLAN.count }} 题）</button>
      </div>
    </div>

    <div class="filter-bar">
      <button
        v-for="f in WRONG_FILTERS" :key="f.key"
        class="chip" :class="{ active: filter === f.key }"
        @click="setFilter(f.key)"
      >{{ f.label }}</button>
      <span style="width: 12px"></span>
      <button class="chip" @click="push('已切换到近 7 天新增（演示）')">近 7 天新增</button>
      <button class="chip" @click="push('高频错点：主旨题（演示）')">高频错点 · 主旨题</button>
    </div>

    <div v-if="!shown.length" class="card empty-tip">该分类下暂无待复习错题 🎉</div>

    <div v-for="w in shown" :key="w.id" class="card wrong-card">
      <div class="top">
        <span :class="w.tagCls">{{ w.tag }}</span>
        <span>{{ w.ref }}</span>
        <span>{{ w.source }}</span>
        <span v-if="w.wrongTimes">错 {{ w.wrongTimes }} 次</span>
        <div class="note-actions">
          <button class="btn btn-o" @click="redo">重做本题</button>
          <button class="btn btn-g" @click="master(w.id)">已掌握</button>
        </div>
      </div>
      <div class="stem"><b>{{ w.stem }}</b></div>
      <div class="cmp">
        <span class="wrong">✗ 你的答案：{{ w.yours }}</span>
        <span v-if="w.correct" class="right">✓ 正确答案：{{ w.correct }}</span>
        <span v-if="w.scoreLabel" class="right">{{ w.scoreLabel }}</span>
      </div>
      <div class="exp"><b>解析：</b>{{ w.explain }}</div>
    </div>

    <div class="card plan">
      <div class="plan-badge">复习</div>
      <div class="plan-info">
        <b>今日复习计划 · {{ REVIEW_PLAN.count }} 题</b>
        <div class="plan-note">{{ REVIEW_PLAN.note }}</div>
      </div>
      <button class="btn btn-p" @click="startReview">立即开始 →</button>
    </div>
  </div>
</template>

<style scoped>
.head { display: flex; justify-content: space-between; align-items: flex-end; flex-wrap: wrap; gap: 12px; margin-bottom: 18px; }
.head h1 { font-size: 22px; font-weight: 700; }
.head p { font-size: 13px; color: var(--text-3); margin-top: 2px; }
.head-acts { display: flex; gap: 10px; }
.wrong-card { padding: 20px 24px; margin-bottom: 14px; }
.wrong-card .top { display: flex; gap: 10px; align-items: center; margin-bottom: 10px; font-size: 12px; color: var(--text-3); flex-wrap: wrap; }
.wrong-card .stem { font-size: 14.5px; margin-bottom: 12px; }
.wrong-card .cmp { display: flex; gap: 24px; font-size: 13px; margin-bottom: 12px; flex-wrap: wrap; }
.wrong-card .cmp .wrong { color: var(--red); }
.wrong-card .cmp .right { color: var(--green); }
.wrong-card .exp { font-size: 13px; color: var(--text-2); background: var(--bg); border-radius: 8px; padding: 12px 16px; border-left: 3px solid var(--amber); }
.wrong-card .exp b { color: var(--amber); }
.note-actions { margin-left: auto; display: flex; gap: 8px; }
.note-actions .btn { padding: 6px 14px; font-size: 12px; }
.plan { margin-top: 20px; padding: 20px 24px; display: flex; align-items: center; gap: 16px; flex-wrap: wrap; }
.plan-badge { width: 40px; height: 40px; border-radius: 10px; background: #f5f3ff; color: #7c3aed; display: flex; align-items: center; justify-content: center; font-size: 12px; font-weight: 700; }
.plan-info { flex: 1; min-width: 240px; }
.plan-info b { font-size: 14px; }
.plan-note { font-size: 12px; color: var(--text-3); }
</style>
