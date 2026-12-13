<script setup>
import { ref, computed, onMounted, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useToast } from '@/composables/useToast'
import { useAuthStore } from '@/stores/auth'
import { api } from '@/api'
import { REVIEW_PLAN } from '@/data/wrongBook'

const router = useRouter()
const auth = useAuthStore()
const { push } = useToast()

const filter = ref('all')
const mastered = ref(new Set())
// 只展示服务端真实错题，不再使用静态示例数据
const items = ref([])
const loadError = ref('')

const FILTER_DEFS = [
  { key: 'all', label: '全部' },
  { key: 'listening', label: '听力' },
  { key: 'reading', label: '阅读' },
  { key: 'writing', label: '写作' },
  { key: 'translation', label: '翻译' }
]

// 已登录：拉取真实错题本（客观题来自 exam_submission_answers，主观题来自 exam_submission_essays）
async function loadWrong() {
  if (!auth.isLogged) { items.value = []; loadError.value = ''; return }
  // 登录态刚恢复但 token 未同步完成时不发请求，避免旧 token 的 401 干扰
  if (!auth.hasToken) return
  try {
    const d = await api.fetchMyWrong()
    items.value = (d && d.list) ? d.list : []
    loadError.value = ''
  } catch (e) {
    items.value = []
    loadError.value = e?.message || '未知错误'
  }
}
onMounted(loadWrong)
watch([() => auth.isLogged, () => auth.token], loadWrong)

const shown = computed(() =>
  items.value.filter((w) => (filter.value === 'all' || w.part === filter.value) && !mastered.value.has(w.id))
)
const filters = computed(() =>
  FILTER_DEFS.map((f) => ({
    key: f.key,
    label: f.key === 'all'
      ? `全部 ${items.value.length}`
      : `${f.label} ${items.value.filter((w) => w.part === f.key).length}`
  }))
)
const counts = computed(() => ({
  total: items.value.length,
  toReview: items.value.filter((w) => !mastered.value.has(w.id)).length,
  mastered: mastered.value.size
}))

function setFilter(k) { filter.value = k }
function master(id) {
  mastered.value = new Set([...mastered.value, id])
  push('已标记为掌握，将按遗忘曲线抽查')
}
// 重做本题：跳到该题所属试卷（mock 模式，需带齐定位参数）
function redo(w) {
  if (!w || !w.y || !w.m || !w.set) { push('暂无可定位的试卷信息'); return }
  router.push({ path: '/exam', query: { mode: 'mock', level: w.level, y: w.y, m: w.m, set: w.set } })
}
// 开始今日复习：跳到第一道待复习错题所属试卷（resume 优先恢复进度）
function startReview() {
  const w = shown.value[0] || items.value[0]
  if (!w || !w.y || !w.m || !w.set) { push('暂无待复习错题'); return }
  router.push({ path: '/exam', query: { mode: 'resume', level: w.level, y: w.y, m: w.m, set: w.set } })
}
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
        <button class="btn btn-p" @click="startReview">开始今日复习（{{ items.length }} 题）</button>
      </div>
    </div>

    <div v-if="!auth.isLogged" class="card data-hint">登录后可查看你的真实错题本。</div>
    <div v-else-if="loadError" class="card data-hint">真实错题加载失败：{{ loadError }}</div>

    <div class="filter-bar">
      <button
        v-for="f in filters" :key="f.key"
        class="chip" :class="{ active: filter === f.key }"
        @click="setFilter(f.key)"
      >{{ f.label }}</button>
      <span style="width: 12px"></span>
      <button class="chip" @click="push('已切换到近 7 天新增（演示）')">近 7 天新增</button>
      <button class="chip" @click="push('高频错点：主旨题（演示）')">高频错点 · 主旨题</button>
    </div>

    <div v-if="!shown.length" class="card empty-tip">{{ auth.isLogged ? '该分类下暂无待复习错题 🎉' : '登录后可查看你的真实错题本' }}</div>

    <div v-for="w in shown" :key="w.id" class="card wrong-card">
      <div class="top">
        <span :class="w.tagCls">{{ w.tag }}</span>
        <span>{{ w.ref }}</span>
        <span>{{ w.source }}</span>
        <span v-if="w.wrongTimes">错 {{ w.wrongTimes }} 次</span>
        <div class="note-actions">
          <button class="btn btn-o" @click="redo(w)">重做本题</button>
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
        <b>今日复习计划 · {{ items.length }} 题</b>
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
.data-hint { margin-bottom: 16px; padding: 10px 16px; font-size: 13px; color: var(--text-2); background: #eff6ff; border: 1px solid #bfdbfe; }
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
