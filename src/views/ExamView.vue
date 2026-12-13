<script setup>
import { ref, reactive, computed, watch, onMounted, onBeforeUnmount, nextTick } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useExamStore } from '@/stores/exam'
import { useToast } from '@/composables/useToast'
import { api } from '@/api'
import QuestionItem from '@/components/QuestionItem.vue'
import AnswerSheet from '@/components/AnswerSheet.vue'
import { useExamFullscreen } from '@/composables/useExamFullscreen'

const route = useRoute()
const router = useRouter()
const exam = useExamStore()
const { push } = useToast()
const fullscreen = useExamFullscreen()
const isImmersive = computed(() => fullscreen.immersive.value)
const isBrowserFull = computed(() => fullscreen.browserFull.value)

// 左上按钮：浏览器已全屏 → 退出（恢复导航栏 + 退出原生全屏）；否则申请进入。
// 以「浏览器全屏」为准，因为沉浸式全屏可能在自动申请被拒时已生效。
async function toggleFullscreen() {
  if (fullscreen.browserFull.value) await fullscreen.exit()
  else await fullscreen.enter({ browser: true })
}

const loading = ref(true)
const loadError = ref('')
const paper = ref(null) // { paper: {...}, parts: [...] }
const mode = ref('mock') // mock | resume | review
const level = ref('CET-6')

const sel = reactive({}) // seq -> letter
const essays = reactive({ writing: '', translation: '' })
const remaining = ref(0)
const curQ = ref(0)
const submitted = ref(false)
const paused = ref(false)
const showResult = ref(false)
const bankPop = ref(null) // 选词填空下拉浮层 { seq, m, x, y }
// 成绩报告（review）：写作/翻译解析拆成「参考答案解析」与「AI 点评」两个 tab
const subGrades = ref({}) // type(writing/translation) -> { score, max_score, comment }，来自后端异步 AI 批改
const subPending = ref(false) // 主观题评分仍在异步处理
const explainTab = ref({ writing: 'ref', translation: 'ref' }) // 每个主观 Part 当前展示的 tab
// AI 评语按提示词约定含「1）总评 2）具体改进意见 3）句子改进」，拆分为独立块展示
const COMMENT_LABELS = ['总评', '具体改进意见', '句子改进']
function commentBlocks(text) {
  if (!text) return []
  const segs = String(text)
    .split(/(?=\s*(?:[123][）.、])\s*)/)
    .map((s) => s.replace(/^\s*(?:[123][）.、])\s*/, '').trim())
    .filter(Boolean)
  if (segs.length >= 2) {
    return segs.slice(0, 3).map((s, i) => ({ label: COMMENT_LABELS[i] || '其他', text: s }))
  }
  return []
}
let timer = null

const ROMAN = ['', 'Ⅰ', 'Ⅱ', 'Ⅲ', 'Ⅳ']
const roman = (n) => ROMAN[n] || n
const isObjective = (t) => t === 'choice' || t === 'fill_blank' || t === 'statement_match'

const meta = computed(() => paper.value?.paper || {})
const parts = computed(() => paper.value?.parts || [])
const isReview = computed(() => mode.value === 'review' || submitted.value)

// 客观题扁平化（含材料与 Part 归属），按题号升序
const objectiveQs = computed(() => {
  const out = []
  for (const p of parts.value) {
    for (const s of p.sections || []) {
      for (const m of s.materials || []) {
        for (const q of m.questions || []) if (isObjective(q.type)) out.push({ q, material: m, part: p })
      }
    }
    for (const m of p.materials || []) {
      for (const q of m.questions || []) if (isObjective(q.type)) out.push({ q, material: m, part: p })
    }
  }
  return out.sort((a, b) => a.q.seq - b.q.seq)
})

const nums = computed(() => objectiveQs.value.map((x) => x.q.seq))
// 两张答题卡：卡1 = Part 1~2（写作·听力），卡2 = Part 3~4（阅读·翻译）
const numsCard1 = computed(() => objectiveQs.value.filter((x) => x.part.no <= 2).map((x) => x.q.seq))
const numsCard2 = computed(() => objectiveQs.value.filter((x) => x.part.no >= 3).map((x) => x.q.seq))
// 答题卡按 Part 分组：卡1 = Part1 写作(主观) + Part2 听力(客观)；卡2 = Part3 阅读 + Part4 翻译(主观)
const card1Groups = computed(() => [
  { title: 'Part 1 写作', type: 'subjective', label: '写作', key: 'writing', done: partAnswered(1), cur: activePart.value === 1 },
  { title: 'Part 2 听力', type: 'fill', numbers: numsCard1.value }
])
const card2Groups = computed(() => [
  { title: 'Part 3 阅读', type: 'fill', numbers: numsCard2.value },
  { title: 'Part 4 翻译', type: 'subjective', label: '翻译', key: 'translation', done: partAnswered(4) }
])
// 每题允许填入的选项字母（大写），用于答题卡填空题校验（覆盖 choice / 词库填空 / 段落匹配等所有客观题）
const allowedLetters = computed(() => {
  const map = {}
  for (const x of objectiveQs.value) {
    map[x.q.seq] = optionsOf(x.q, x.material).map((o) => (o.letter || '').toUpperCase()).filter(Boolean)
  }
  return map
})
function onPickSubjective(key) {
  if (key === 'writing') jumpPart(1)
  else if (key === 'translation') jumpPart(4)
}
// 答题卡填空题输入：小写转大写，只保留该题选项里的字母，最多 3 位，写回 sel
function onFill({ n, v }) {
  const allow = allowedLetters.value[n]
  const up = v.toUpperCase()
  const valid = allow && allow.length
    ? up.split('').filter((ch) => allow.includes(ch))
    : up.split('').filter((ch) => /[A-Z]/.test(ch))
  sel[n] = valid.slice(0, 3).join('')
}
const answered = computed(() => Object.keys(sel).length)
const objRight = computed(() => objectiveQs.value.filter((x) => sel[x.q.seq] === x.q.answer).length)
const objScore = computed(() => objectiveQs.value.reduce((s, x) => s + (sel[x.q.seq] === x.q.answer ? x.q.score : 0), 0))
const objectiveFull = computed(() => objectiveQs.value.reduce((s, x) => s + x.q.score, 0))
const score = computed(() => Math.round(objScore.value))

const key = computed(() => exam.key(level.value, route.query.y || 'X', route.query.m || 'X', route.query.set || '1'))

// 有效选项：choice 用题目自带选项；fill_blank 用词库；statement_match 用 A~P 段落
function optionsOf(q, material) {
  if (q.type === 'fill_blank') {
    return Object.entries(material.wordBank || {}).sort(([a], [b]) => (a < b ? -1 : 1)).map(([letter, text]) => ({ letter, text }))
  }
  if (q.type === 'statement_match') {
    return matchLetters(material).map((letter) => ({ letter, text: 'Paragraph ' + letter }))
  }
  return q.options || []
}

// 段落匹配：从正文解析实际存在的段落字母（与 matchHtml 的段落切分规则一致）
const MATCH_FALLBACK = Array.from({ length: 16 }, (_, i) => String.fromCharCode(65 + i))
const matchLetterCache = new WeakMap()
function matchLetters(m) {
  if (matchLetterCache.has(m)) return matchLetterCache.get(m)
  const set = new Set()
  for (const line of String(m?.content || '').split(/\n+/)) {
    const hit = line.trim().match(/^([A-P])\)\s*/)
    if (hit) set.add(hit[1])
  }
  const letters = set.size ? [...set].sort() : MATCH_FALLBACK
  matchLetterCache.set(m, letters)
  return letters
}
// statement 行内下拉选择段落：与词库/点段落作答共用 sel，并同步当前题
function onMatchSelect(seq, e) {
  if (submitted.value) return
  const letter = e.target.value
  if (letter) sel[seq] = letter
  else delete sel[seq]
  curQ.value = seq
}

// ---- 选词填空（word_bank）：不逐题渲染 26~35，原文空位 + 词库面板作答 ----

// word_bank 材料的题目不渲染成逐题块（无词库的异常数据兜底为正常渲染）
function materialQuestions(m) {
  if (m.type === 'matching') return [] // 段落匹配不逐题渲染：statement 列表 + 点正文段落作答
  return m.type === 'word_bank' && m.wordBank && Object.keys(m.wordBank).length ? [] : (m.questions || [])
}

function bankOptions(m) {
  return Object.entries(m.wordBank || {}).sort(([a], [b]) => (a < b ? -1 : 1)).map(([letter, text]) => ({ letter, text }))
}
function bankWord(m, letter) {
  return (m.wordBank || {})[letter] || ''
}
// 解析列表行内答案标注样式（对/错）
function expCls(q) {
  return sel[q.seq] === q.answer ? 'ok' : 'nope'
}
// 该词是否已被本材料任一空选用（提示已用，但仍可点击替换）
function isBankUsed(m, letter) {
  return m.questions.some((q) => sel[q.seq] === letter)
}
// 词库项是否为「当前空」的作答/正确答案标注
function bankMark(m, letter) {
  const q = m.questions.find((x) => x.seq === curQ.value)
  if (!q) return ''
  if (isReview.value) {
    if (letter === q.answer) return 'right'
    if (sel[q.seq] === letter) return 'wrong'
    return ''
  }
  return !submitted.value && sel[q.seq] === letter ? 'cur' : ''
}
// 选中某字母 → 填入「当前题」（当前题不属于本材料时取第一个未答题），并自动跳到下一题。
// 选词填空（词库字母）与段落匹配（段落字母）共用。
function pickFor(m, letter) {
  if (submitted.value) return
  const seqs = m.questions.map((q) => q.seq)
  let target = seqs.includes(curQ.value) ? curQ.value : seqs.find((s) => !sel[s])
  if (!target) target = seqs[0]
  sel[target] = letter
  curQ.value = target
  const next = seqs.slice(seqs.indexOf(target) + 1).find((s) => !sel[s]) || seqs.find((s) => !sel[s])
  if (next) curQ.value = next
}
// 点正文：选词填空空位 → 打开该题号的下拉（选项为 word bank 单词）；段落匹配段落 → 用段落字母作答当前题
function onPassageClick(e, m) {
  if (submitted.value) return
  const blank = e.target.closest('.blank')
  if (blank) {
    const seq = Number(blank.dataset.seq)
    if (!seq) return
    curQ.value = seq
    if (m && m.type === 'word_bank') openBankPop(blank, m, seq)
    return
  }
  if (m && m.type === 'matching') {
    const para = e.target.closest('.para')
    if (para && para.dataset.par) pickFor(m, para.dataset.par)
  }
}

// 选词填空：点击题号弹出下拉浮层，选项来自该材料的 word bank（A~O）
function openBankPop(el, m, seq) {
  if (bankPop.value?.seq === seq) { bankPop.value = null; return } // 再点同一题号收起
  const r = el.getBoundingClientRect()
  const W = 248, H = 300
  const x = Math.max(8, Math.min(r.left, window.innerWidth - W - 12))
  let y = r.bottom + 6
  if (y + H > window.innerHeight) y = Math.max(8, r.top - H - 6) // 靠近视口底部时向上展开
  bankPop.value = { seq, m, x, y }
}
function chooseBank(letter) {
  const p = bankPop.value
  if (!p) return
  if (letter) sel[p.seq] = letter
  else delete sel[p.seq]
  curQ.value = p.seq
  bankPop.value = null
}
// 点击浮层和题号以外的地方收起（捕获阶段，先于业务点击执行）
function onDocClick(e) {
  if (!bankPop.value) return
  if (e.target.closest?.('.bank-pop') || e.target.closest?.('.blank')) return
  bankPop.value = null
}

// 段落匹配（matching）：按段落渲染，段首 A) 加粗、段间留白，仿卷面排版
function matchHtml(content) {
  if (!content) return ''
  return content
    .split(/\n+/) // 导入时空行被剥离，段落间为单换行，每行即一段
    .map((s) => s.trim())
    .filter(Boolean)
    .map((p) => {
      const m = p.match(/^([A-P])\)\s*/)
      if (!m) return '<p class="para">' + p + '</p>'
      return '<p class="para" data-par="' + m[1] + '"><b class="para-no">' + m[1] + ')</b><span class="para-body">' + p.slice(m[0].length) + '</span></p>'
    })
    .join('')
}

// 材料正文渲染入口：匹配题按段落排版，其余走空号横线逻辑
// 仔细阅读（careful_reading）：按段落渲染，每段首行缩进两字
function readingHtml(content) {
  if (!content) return ''
  return content
    .split(/\n+/)
    .map((s) => s.trim())
    .filter(Boolean)
    .map((p) => '<p class="rd-para">' + p + '</p>')
    .join('')
}

function renderContent(m) {
  if (!m.content) return ''
  if (m.type === 'matching') return matchHtml(m.content)
  if (m.type === 'careful_reading') return readingHtml(m.content)
  return passageHtml(m.content, m)
}

// 选词填空原文里的 <u>26</u> 空号 → 填空横线（题号在横线上方，已作答显示所选词）
function passageHtml(content, m) {
  if (!content) return ''
  const qBySeq = {}
  for (const q of (m ? m.questions : [])) qBySeq[q.seq] = q
  return content.replace(/<u>(\d+)<\/u>/g, (raw, n) => {
    const seq = Number(n)
    const q = qBySeq[seq]
    let grade = ''
    if (isReview.value && q && sel[seq]) grade = sel[seq] === q.answer ? ' right' : ' wrong'
    // 选中后空位只显示所选单词（不显示词库字母）
    const word = sel[seq] ? `<span class="blank-word${grade}">${bankWord(m, sel[seq])}</span>` : ''
    const active = !submitted.value && seq === curQ.value ? ' active' : ''
    return `<span class="blank${active}" data-seq="${n}"><span class="blank-no">${n}</span>${word}<span class="blank-line"></span></span>`
  })
}

function partAnswered(part) {
  if (part.no === 1) return !!essays.writing.trim()
  if (part.no === 4) return !!essays.translation.trim()
  return objectiveQs.value.some((x) => x.part.no === part.no && sel[x.q.seq])
}

const clockText = computed(() => fmt(remaining.value))
const warn = computed(() => remaining.value <= 300)
function fmt(s) { s = Math.max(0, s); const p = (n) => String(n).padStart(2, '0'); return `${p((s / 3600) | 0)}:${p(((s % 3600) / 60) | 0)}:${p(s % 60)}` }

function startTimer() {
  clearInterval(timer)
  timer = setInterval(() => {
    if (paused.value || submitted.value) return
    remaining.value--
    if (remaining.value <= 0) { remaining.value = 0; push('时间到，系统自动交卷'); submit(true) }
  }, 1000)
}
function togglePause() { paused.value = !paused.value; push(paused.value ? '已暂停计时' : '计时继续') }

function select(seq, letter) {
  if (submitted.value) return
  sel[seq] = letter
  curQ.value = seq
}
function pick(seq) {
  curQ.value = seq
  nextTick(() => {
    // 常规题滚到题块；选词填空（不渲染题块）滚到原文对应空位
    const el = document.getElementById('q-' + seq) || document.querySelector(`.blank[data-seq="${seq}"]`)
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' })
  })
}

async function submit(auto = false) {
  if (submitted.value) { showResult.value = true; return }
  submitted.value = true
  bankPop.value = null
  paused.value = false
  clearInterval(timer)
  const y = Number(route.query.y), m = Number(route.query.m), set = Number(route.query.set)
  // 作答用时（秒）= 总时长 − 剩余
  const durationSec = Math.max(0, Math.round((meta.value.durationMin || 140) * 60 - remaining.value))
  // 客观题作答序列：{seq, answer}
  const answers = Object.entries(sel).map(([seq, ans]) => ({ seq: Number(seq), answer: String(ans || '') }))

  // 交卷后拉 review 卷判分 / 展示逐题解析
  try {
    paper.value = await api.fetchExam({ level: level.value, y, m, set, mode: 'review' })
  } catch (e) {
    push('判分失败：' + e.message)
  }

  // 上报后端批改落库（失败不影响本地判分展示）
  try {
    const res = await api.submitExam({
      level: level.value, y, m, set, durationSec,
      essays: { writing: essays.writing, translation: essays.translation },
      answers
    })
    if (res && typeof res.correct_count === 'number') {
      push(`已交卷 · 客观题 ${res.correct_count}/${res.total_objective}`)
    }
    // 交卷成功：通知首页 / 试卷列表等页面刷新真实数据（同页事件 + 跨标签页 storage）
    try {
      localStorage.setItem('exam_data_version', String(Date.now()))
      window.dispatchEvent(new Event('exam:data-changed'))
    } catch { /* 隐私模式下 localStorage 可能不可写 */ }
  } catch (e) {
    push('提交记录失败：' + e.message)
  }

  exam.saveSession(key.value, { sel: { ...sel }, essays: { ...essays }, remaining: remaining.value, answered: answered.value, submitted: true, score: score.value })
  showResult.value = true
  if (!auto) push('已交卷')
}

function backToList() { router.push('/papers') }

// 作答即持久化快照，供「继续作答」恢复
watch([() => ({ ...sel }), () => ({ ...essays })], () => {
  if (submitted.value || mode.value === 'review') return
  exam.saveSession(key.value, { sel: { ...sel }, essays: { ...essays }, remaining: remaining.value, answered: answered.value, submitted: false })
})

async function load() {
  const qMode = route.query.mode
  mode.value = qMode === 'review' ? 'review' : qMode === 'resume' ? 'resume' : 'mock'
  if (route.query.level) level.value = route.query.level

  const y = Number(route.query.y), m = Number(route.query.m), set = Number(route.query.set)
  if (!level.value || !y || !m || !set) {
    loadError.value = '缺少试卷定位参数（level / y / m / set）'
    loading.value = false
    return
  }

  loading.value = true
  try {
    const review = mode.value === 'review'
    paper.value = await api.fetchExam({ level: level.value, y, m, set, mode: review ? 'review' : 'mock' })

    const total = (meta.value.durationMin || 140) * 60
    if (mode.value === 'review') {
      submitted.value = true
      remaining.value = 0
      // 成绩报告入口会带 subId：拉取该次真实提交，还原用户作答与作文
      const subId = Number(route.query.subId)
      if (subId) {
        try {
          const sub = await api.fetchSubmission(subId)
          if (sub && Array.isArray(sub.answers)) {
            for (const a of sub.answers) {
              // 客观题还原选项；写作/翻译原文存于 essays（答案列存不下整篇作文）
              if (a.question_type === 'writing' || a.question_type === 'translation') continue
              sel[a.seq_no] = a.user_answer || ''
            }
          }
          if (sub && sub.essays) {
            essays.writing = sub.essays.writing || ''
            essays.translation = sub.essays.translation || ''
          }
          if (sub && Array.isArray(sub.subjective)) {
            const g = {}
            for (const x of sub.subjective) g[x.type] = x
            subGrades.value = g
            subPending.value = !!sub.subjective_pending
          }
        } catch {
          /* 还原失败不影响查看试卷 */
        }
      }
    } else {
      const saved = mode.value === 'resume' ? exam.getSession(key.value) : null
      if (saved && !saved.submitted) {
        Object.assign(sel, saved.sel || {})
        essays.writing = saved.essays?.writing || ''
        essays.translation = saved.essays?.translation || ''
        remaining.value = saved.remaining ?? total
        const ks = Object.keys(sel).map(Number)
        curQ.value = ks.length ? Math.max(...ks) + 1 : 1
      } else {
        remaining.value = total
      }
      startTimer()
    }
  } catch (e) {
    loadError.value = e.message || '试卷加载失败'
  } finally {
    loading.value = false
  }
}

// 左侧考试流程导航：随滚动高亮当前所在 Part
const activePart = ref(1)
function onScroll() {
  if (bankPop.value) bankPop.value = null // 浮层为 fixed 定位，滚动后不再贴合题号
  let cur = parts.value[0]?.no ?? 1
  for (const p of parts.value) {
    const el = document.getElementById('part-' + p.no)
    if (el && el.getBoundingClientRect().top <= window.innerHeight * 0.35) cur = p.no
  }
  activePart.value = cur
}
// 当前应展示的答题卡：滚动到 Part 1~2 → 卡1，Part 3~4 → 卡2
const activeCard = computed(() => (activePart.value <= 2 ? 1 : 2))
function jumpPart(no) {
  activePart.value = no
  document.getElementById('part-' + no)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

onMounted(() => {
  load()
  window.addEventListener('scroll', onScroll, { passive: true })
  document.addEventListener('click', onDocClick, true)
  fullscreen.bind()
  // 开始模考 / 继续作答：进入全屏。列表页点击时已借该手势申请过原生全屏（SPA 跳转不会重置），
  // 这里兜底再试一次；直接输入 URL 访问时浏览器会因缺少手势拒绝，降级为页面级全屏并给出引导。
  if (route.query.mode !== 'review') {
    fullscreen.enter({ browser: true }).then(() => {
      if (!fullscreen.browserFull.value) push('浏览器未允许自动全屏，点左上角「进入全屏」即可')
    })
  }
})
onBeforeUnmount(() => {
  clearInterval(timer)
  window.removeEventListener('scroll', onScroll)
  document.removeEventListener('click', onDocClick, true)
  fullscreen.unbind()
  fullscreen.exit() // 离开答题页：恢复导航栏，并退出浏览器全屏
})
</script>

<template>
  <div class="exam-root" :class="{ immersive: isImmersive }">
  <div class="ctrl-bar">
    <button
      v-if="mode !== 'review'"
      class="fs-btn"
      :title="isBrowserFull ? '退出全屏，恢复导航栏' : '进入全屏'"
      @click="toggleFullscreen"
    ><span class="fs-ico">{{ isBrowserFull ? '⤡' : '⤢' }}</span>{{ isBrowserFull ? '退出全屏' : '进入全屏' }}</button>
    <span class="lbl">答题页</span>
    <span class="mode-badge" :class="mode === 'review' ? 'mc-review' : mode === 'resume' ? 'mc-resume' : 'mc-mock'">
      {{ mode === 'review' ? '◉ 查看解析' : mode === 'resume' ? '⟳ 继续作答' : '▶ 开始模考' }}
    </span>
    <div class="head-ctrl">
      <div v-if="mode !== 'review'" class="timer"><span class="cap">本场剩余</span><span class="clock" :class="{ warn }">{{ clockText }}</span></div>
      <span class="ctrl-hint">{{ mode === 'review' ? '逐题答案解析' : mode === 'resume' ? '已回填上次答案' : '完整计时作答' }}</span>
      <button v-if="mode !== 'review'" class="btn btn-g sm" @click="togglePause">{{ paused ? '继续' : '暂停' }}</button>
      <button v-if="mode !== 'review'" class="btn btn-p sm" @click="submit()">交卷</button>
    </div>
  </div>

  <div class="wrap">
    <div v-if="loading" class="card empty-tip">试卷加载中…</div>
    <div v-else-if="loadError" class="card empty-tip">⚠ {{ loadError }} <button class="btn btn-o sm" @click="backToList">返回列表</button></div>

    <template v-else>
      <div class="exam-layout">
        <nav class="part-nav">
          <div v-for="part in parts" :key="part.no" class="pn" :class="{ active: activePart === part.no }" @click="jumpPart(part.no)">
            <b>Part {{ roman(part.no) }}</b><span>{{ part.name }}</span>
          </div>
        </nav>
        <main class="exam-main">
      <div class="exam-head">
        <div class="t">{{ meta.title || '模拟考试' }}</div>
      </div>

      <div class="exam-body">
        <div class="q-area">
          <section v-for="part in parts" :key="part.no" :id="'part-' + part.no" class="sec-block">
            <div class="sec-h"><span class="no">Part {{ roman(part.no) }}</span><span class="nm">{{ part.name }}</span><span class="dur">（{{ part.timeLimit }} minutes）</span></div>
            <div v-if="part.directions" class="q-instruction" v-html="part.directions"></div>

            <!-- 有 Section 的 Part（听力 / 阅读） -->
            <template v-for="section in part.sections" :key="section.no">
              <div class="sub-sec">
                <div class="sub-h">Section {{ section.no }}</div>
                <div v-if="section.directions" class="q-instruction" v-html="section.directions"></div>
                <div v-for="(material, mi) in section.materials" :key="mi" class="material">
                  <div v-if="material.name || material.title" class="material-head"><span v-if="material.name" v-html="material.name"></span><span v-if="material.title" class="material-title" v-html="material.title"></span></div>
                  <div v-if="material.content" class="passage" :class="{ 'no-scroll': material.type === 'word_bank' || material.type === 'matching' || material.type === 'careful_reading' }" v-html="renderContent(material)" @click="onPassageClick($event, material)"></div>
                  <div v-if="isReview && material.script" class="passage script">{{ material.script }}</div>
                  <div v-if="isReview && material.contentTrans" class="passage trans">{{ material.contentTrans }}</div>
                  <!-- 选词填空：点击文中题号下拉选词；下方词库仍可直接点词作答 -->
                  <div v-if="material.type === 'word_bank' && material.wordBank" class="bank-tip">
                    点击文中蓝色题号可下拉选词，选中后空位显示所选单词
                  </div>
                  <div v-if="material.type === 'word_bank' && material.wordBank" class="word-bank">
                    <button
                      v-for="o in bankOptions(material)" :key="o.letter"
                      class="wb-item" :class="bankMark(material, o.letter)"
                      :disabled="submitted"
                      @click="pickFor(material, o.letter)"
                    ><b>{{ o.letter }})</b> {{ o.text }}</button>
                  </div>
                  <div v-if="material.type === 'word_bank' && isReview" class="bank-explain">
                    <div v-for="q in material.questions" :key="q.seq" class="bank-exp-row">
                      <b>{{ q.seq }}.</b>
                      <span :class="expCls(q)">{{ sel[q.seq] || '未答' }} → {{ q.answer }} {{ bankWord(material, q.answer) }}</span>
                      <span class="exp-text">{{ (q.explanation || []).map((b) => b.text).join(' ') }}</span>
                    </div>
                  </div>
                  <!-- 段落匹配：statement 列表（替代逐题渲染），点正文段落作答 -->
                  <div v-if="material.type === 'matching'" class="match-q">
                    <div v-for="q in material.questions" :key="q.seq" class="mq-row" :id="'q-' + q.seq" :class="{ cur: curQ === q.seq }" @click="curQ = q.seq">
                      <span class="mq-no">{{ q.seq }}.</span><span class="mq-stem">{{ q.stem }}</span>
                      <select
                        class="mq-select"
                        :class="{ done: sel[q.seq], right: isReview && sel[q.seq] === q.answer, wrong: isReview && sel[q.seq] && sel[q.seq] !== q.answer }"
                        :value="sel[q.seq] || ''"
                        :disabled="submitted"
                        :aria-label="'第 ' + q.seq + ' 题选择段落'"
                        @click.stop
                        @change="onMatchSelect(q.seq, $event)"
                      >
                        <option value="">--</option>
                        <option v-for="L in matchLetters(material)" :key="L" :value="L">{{ L }}</option>
                      </select>
                      <span v-if="isReview" class="mq-exp">{{ q.answer }} · {{ (q.explanation || []).map((b) => b.text).join(' ') }}</span>
                    </div>
                  </div>
                  <QuestionItem
                    v-for="q in materialQuestions(material)" :key="q.seq"
                    :q="q" :options="optionsOf(q, material)" :selected="sel[q.seq] || ''" :graded="isReview"
                    @select="(l) => select(q.seq, l)"
                  />
                </div>
              </div>
            </template>

            <!-- 无 Section 的材料（写作 / 翻译）：题目、作答、解析同属一张卡片 -->
            <template v-for="material in part.materials" :key="material.type">
              <div class="subj-card" :class="{ 'q-card': isReview }">
                <!-- 写作：题目要求已由 Part.directions 展示，材料 content 为空，不再单独渲染 -->
                <div v-if="material.type === 'writing' && material.content" class="writing-prompt" v-html="material.content"></div>
                <div v-if="material.type === 'translation'" class="trans-cn" v-html="material.content"></div>
                <div v-if="isReview" class="subj-answer-head"><span class="qc-detail-name">我的作答</span></div>
                <textarea v-if="material.type === 'writing'" v-model="essays.writing" class="writing-box" :disabled="submitted" placeholder="在此作答（150–200 词）…"></textarea>
                <textarea v-if="material.type === 'translation'" v-model="essays.translation" class="writing-box trans-box" :disabled="submitted" placeholder="Enter your translation here…"></textarea>
                <div v-if="isReview" class="qc-detail">
                  <div class="qc-detail-bar">
                    <span class="qc-detail-name">解析与点评</span>
                    <div class="tabs">
                      <button :class="{ active: explainTab[material.type] === 'ref' }" @click="explainTab[material.type] = 'ref'">参考答案解析</button>
                      <button :class="{ active: explainTab[material.type] === 'ai' }" @click="explainTab[material.type] = 'ai'">AI 点评</button>
                    </div>
                  </div>
                  <div v-show="explainTab[material.type] === 'ref'" class="explain">
                    <div v-for="q in material.questions" :key="q.seq" class="ref-group">
                      <div v-for="(b, i) in (q.explanation || [])" :key="i" class="ref-card">
                        <div class="ref-card-title"><span class="ref-card-bar"></span>{{ b.label }}</div>
                        <div class="ref-card-body">{{ b.text }}</div>
                      </div>
                    </div>
                  </div>
                  <div v-show="explainTab[material.type] === 'ai'" class="ai-grade">
                    <template v-if="subGrades[material.type]">
                      <div class="ai-score">
                        <span class="ai-score-label">AI 评分</span>
                        <span class="ai-score-val"><b>{{ subGrades[material.type].score }}</b><i v-if="subGrades[material.type].max_score"> / {{ subGrades[material.type].max_score }}</i></span>
                        <span class="ai-score-unit">分</span>
                      </div>
                      <template v-if="commentBlocks(subGrades[material.type].comment).length">
                        <div v-for="(b, i) in commentBlocks(subGrades[material.type].comment)" :key="i" class="ai-card" :class="'ai-card--' + i">
                          <div class="ai-card-title"><span class="ai-card-bar"></span>{{ b.label }}</div>
                          <div class="ai-card-body">{{ b.text }}</div>
                        </div>
                      </template>
                      <div v-else class="ai-card ai-card--0">
                        <div class="ai-card-title"><span class="ai-card-bar"></span>点评</div>
                        <div class="ai-card-body">{{ subGrades[material.type].comment || '（暂无评语）' }}</div>
                      </div>
                    </template>
                    <div v-else class="empty-tip">{{ subPending ? 'AI 批改进行中，稍后刷新查看' : '暂无 AI 点评（本次未提交或尚未批改）' }}</div>
                  </div>
                </div>
              </div>
            </template>
          </section>
        </div>
      </div>
        </main>

        <aside class="side">
          <AnswerSheet v-show="activeCard === 1" :groups="card1Groups" :sel="sel" :current="curQ" @pick="pick" @pick-subjective="onPickSubjective" />
          <AnswerSheet v-show="activeCard === 2" :groups="card2Groups" :sel="sel" :current="curQ" @pick="pick" @pick-subjective="onPickSubjective" @fill="onFill" />
          <div class="warntip">⚠ 听力只播放一遍，请勿暂停回顾。<br />时间用尽系统将<b>自动交卷</b>。</div>
        </aside>
      </div>
    </template>
  </div>
  </div>

  <!-- 选词填空：跟随题号的浮动下拉，选项来自该材料的 word bank -->
  <Teleport to="body">
    <div
      v-if="bankPop && !submitted"
      class="bank-pop"
      :style="{ left: bankPop.x + 'px', top: bankPop.y + 'px' }"
    >
      <div class="bp-title">
        <span>第 {{ bankPop.seq }} 题 · 选择单词</span>
        <button v-if="sel[bankPop.seq]" class="bp-clear" @click="chooseBank('')">清除</button>
      </div>
      <button
        v-for="o in bankOptions(bankPop.m)" :key="o.letter"
        class="bp-opt" :class="{ chosen: sel[bankPop.seq] === o.letter }"
        @click="chooseBank(o.letter)"
      ><b>{{ o.letter }})</b> {{ o.text }}</button>
    </div>
  </Teleport>

  <Teleport to="body">
    <div v-if="showResult" class="modal show" @click.self="showResult = false">
      <div class="box">
        <h3>{{ meta.title || '模拟考试' }} · 客观题成绩</h3>
        <div class="big">{{ score }}<small>/{{ Math.round(objectiveFull) }}</small></div>
        <div><span class="tag" :class="score >= 425 ? 'tag-green' : 'tag-red'">{{ score >= 425 ? '通过 425 分线' : '未达 425 分' }}</span></div>
        <div class="rows">
          <div class="r"><span>客观题正确率</span><b>{{ nums.length ? Math.round((objRight / nums.length) * 100) : 0 }}%（{{ objRight }}/{{ nums.length }}）</b></div>
          <div class="r"><span>写作 / 翻译</span><b>待 AI 批改</b></div>
          <div class="r"><span>已答题目</span><b>{{ answered }} 客观 + {{ essays.writing.trim() ? 1 : 0 }} 写作 + {{ essays.translation.trim() ? 1 : 0 }} 翻译</b></div>
        </div>
        <div class="acts">
          <button class="btn btn-o" @click="showResult = false">查看逐题解析</button>
          <button class="btn btn-p" @click="backToList">返回真题列表</button>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.ctrl-bar { position: sticky; top: 60px; z-index: 90; background: #0f172a; color: #fff; padding: 9px 20px; display: flex; align-items: center; gap: 12px; font-size: 13px; }
/* 左上：退出/进入全屏按钮 */
.fs-btn { display: inline-flex; align-items: center; gap: 6px; flex: none; background: rgba(255,255,255,.1); color: #e2e8f0; border: 1px solid rgba(255,255,255,.22); border-radius: 8px; padding: 7px 12px; font-size: 12.5px; white-space: nowrap; transition: .15s; }
.fs-btn:hover { background: rgba(255,255,255,.2); color: #fff; }
.fs-ico { font-size: 14px; line-height: 1; }
/* 沉浸式全屏：站点导航已隐藏，控制条贴视口顶部、全宽，倒计时/交卷仍在右上 */
.immersive .ctrl-bar { position: fixed; top: 0; left: 0; right: 0; height: 60px; box-sizing: border-box; }
.immersive .wrap { padding-top: 78px; }
.immersive .side, .immersive .part-nav { top: 72px; }
.ctrl-bar .lbl { color: #94a3b8; letter-spacing: 1px; font-size: 11px; }
.mode-badge { font-size: 12px; font-weight: 600; padding: 3px 11px; border-radius: 999px; }
.mc-mock { background: var(--primary); color: #fff; } .mc-resume { background: var(--amber); color: #fff; } .mc-review { background: var(--green); color: #fff; }
.ctrl-hint { color: #94a3b8; font-size: 12px; }
.head-ctrl { margin-left: auto; display: flex; align-items: center; gap: 14px; }
.wrap { padding-top: 22px; max-width: min(1400px, calc(100% - 25px)); margin-left: auto; margin-right: auto; }
.exam-layout { display: grid; grid-template-columns: 140px minmax(0, 1fr) 280px; gap: 20px; align-items: start; }
.exam-main { min-width: 0; }
.empty-tip { text-align: center; padding: 60px 20px; color: var(--text-2); }
.exam-head { background: #fff; border: 1px solid var(--border); border-radius: var(--radius) var(--radius) 0 0; padding: 14px 22px; display: flex; align-items: center; gap: 14px; flex-wrap: wrap; }
.exam-head .t { flex-basis: 100%; text-align: center; font-weight: 700; font-size: 17px; color: #111827; margin-right: 0; }
.timer { display: flex; align-items: center; gap: 8px; font-variant-numeric: tabular-nums; }
.timer .cap { font-size: 12px; color: #94a3b8; }
.timer .clock { background: var(--primary); color: #fff; border-radius: 8px; padding: 8px 16px; font-size: 18px; font-weight: 600; letter-spacing: 1px; }
.timer .clock.warn { background: var(--red); }
.btn.sm { padding: 8px 14px; font-size: 13px; }
.exam-body { border: 1px solid var(--border); border-top: none; border-radius: 0 0 var(--radius) var(--radius); background: #fff; }
.q-area { padding: 26px 30px; }
.sec-block { padding-bottom: 26px; margin-bottom: 26px; border-bottom: 1px dashed var(--border); }
.sec-block:last-child { border-bottom: none; margin-bottom: 0; padding-bottom: 0; }
.sec-h { display: grid; grid-template-columns: 1fr auto 1fr; align-items: center; margin-bottom: 14px; }
.sec-h .no { justify-self: start; font-size: 11px; font-weight: 700; color: #fff; background: var(--primary); border-radius: 6px; padding: 3px 9px; letter-spacing: .5px; }
.sec-h .nm { justify-self: center; font-size: 16px; font-weight: 700; color: #000; }
.sec-h .dur { justify-self: end; font-size: 13px; color: #000; font-weight: 700; }
.q-instruction { font-size: 15px; color: var(--text-2); background: var(--bg); padding: 12px 16px; border-radius: 8px; margin-bottom: 16px; border-left: 3px solid var(--primary); }
.sub-sec { margin-bottom: 18px; }
.sub-h { font-size: 16px; font-weight: 700; color: #000; margin-bottom: 10px; }
.material { margin-bottom: 16px; }
.material-head { font-weight: 600; font-size: 14px; margin-bottom: 8px; }
.material-title { font-weight: 700; color: #000; font-size: 14px; margin-left: 8px; }
.passage { font-size: 14.5px; line-height: 1.9; color: #374151; max-height: 260px; overflow: auto; border: 1px solid var(--border); border-radius: 8px; padding: 14px 16px; margin-bottom: 18px; background: #fcfdfe; white-space: pre-wrap; }
.passage :deep(.blank) { display: inline-flex; flex-direction: column; align-items: center; margin: 0 3px; line-height: 1; cursor: pointer; }
.passage :deep(.blank-no) { font-size: 10px; font-weight: 700; color: var(--primary-dark); line-height: 1.2; border-radius: 4px; padding: 0 3px; }
.passage :deep(.blank:hover) .blank-no { background: var(--primary-light); }
.passage :deep(.blank-line) { display: inline-block; width: 44px; border-bottom: 1.5px solid #1f2937; margin-top: 2px; }
.passage :deep(.blank.active) .blank-no { color: #fff; background: var(--primary); }
.passage :deep(.blank.active) .blank-line { border-color: var(--primary); }
.passage :deep(.blank-word) { font-size: 12px; font-weight: 600; color: var(--primary-dark); line-height: 1.2; max-width: 90px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.passage :deep(.blank-word.right) { color: var(--green); }
.passage :deep(.blank-word.wrong) { color: var(--red); }
.passage.no-scroll { max-height: none; overflow: visible; }
/* 段落匹配正文：段首 A) 加粗，正文换行后与 A) 之后的内容对齐 */
.passage :deep(.para) { display: flex; align-items: flex-start; margin: 0 0 14px; }
.passage :deep(.para:last-child) { margin-bottom: 0; }
.passage :deep(.para-no) { flex: 0 0 auto; margin-right: 6px; font-weight: 700; color: #111827; }
.passage :deep(.para-body) { flex: 1 1 auto; }
/* 仔细阅读正文：每段首行缩进两字 */
.passage :deep(.rd-para) { margin: 0 0 10px; text-indent: 2em; }
.passage :deep(.rd-para:last-child) { margin-bottom: 0; }
/* 选词填空：题号下拉 */
.bank-tip { font-size: 12px; color: var(--primary-dark); background: var(--primary-light); border-left: 3px solid var(--primary); border-radius: 6px; padding: 8px 12px; margin-bottom: 12px; }
.bank-pop { position: fixed; z-index: 300; width: 248px; max-height: 300px; overflow: auto; background: #fff; border: 1px solid var(--border); border-radius: 10px; box-shadow: 0 12px 34px rgba(16,24,40,.2); padding: 6px; }
.bp-title { position: sticky; top: 0; z-index: 1; background: #fff; display: flex; align-items: center; justify-content: space-between; font-size: 12px; font-weight: 600; color: var(--text-2); padding: 7px 10px 9px; border-bottom: 1px solid var(--border); margin-bottom: 4px; }
.bp-opt { display: block; width: 100%; text-align: left; border: none; background: #fff; padding: 6px 10px; border-radius: 6px; font-size: 13px; color: var(--text); }
.bp-opt b { color: var(--primary-dark); margin-right: 6px; }
.bp-opt:hover { background: var(--primary-light); }
.bp-opt.chosen { background: var(--primary); color: #fff; font-weight: 600; }
.bp-opt.chosen b { color: #fff; }
.bp-clear { border: none; background: var(--primary-light); border-radius: 5px; padding: 2px 8px; font-size: 11px; font-weight: 500; color: var(--primary-dark); }
.bp-clear:hover { color: var(--red); background: var(--red-light); }
/* 选词填空词库面板：两列（左 A~H / 右 I~O），仿卷面排版 */
.word-bank { display: grid; grid-template-columns: 1fr 1fr; grid-auto-flow: column; grid-template-rows: repeat(8, auto); gap: 7px 24px; border: 1px solid var(--border); border-radius: 8px; padding: 14px 18px; margin-bottom: 18px; background: #fcfdfe; }
.wb-item { text-align: left; font-size: 14px; color: var(--text); background: transparent; border: none; padding: 3px 8px; border-radius: 6px; cursor: pointer; transition: .12s; }
.wb-item b { color: var(--text-2); font-weight: 600; margin-right: 4px; }
.wb-item:hover:not(:disabled) { background: var(--primary-light); }
.wb-item.used { color: var(--text-3); }
.wb-item.cur { background: var(--primary-light); color: var(--primary-dark); font-weight: 600; }
.wb-item.right { color: var(--green); font-weight: 600; }
.wb-item.wrong { color: var(--red); }
.bank-explain { margin-top: 16px; padding: 14px 0 0; border-top: 1px solid var(--border); }
.bank-explain::before { content: "答案与解析"; display: inline-flex; align-items: center; margin-bottom: 10px; font-size: 12.5px; font-weight: 600; color: var(--text-2); letter-spacing: .2px; border-left: 3px solid var(--primary); padding-left: 8px; }
.bank-exp-row { font-size: 13px; line-height: 1.7; color: var(--text-2); }
.bank-exp-row .ok { color: var(--green); font-weight: 600; }
.bank-exp-row .nope { color: var(--red); font-weight: 600; }
.bank-exp-row .exp-text { display: block; }
/* 段落匹配：statement 列表 + 行内答案下拉框 */
.match-q { border: 1px solid var(--border); border-radius: 8px; padding: 4px 12px; margin-bottom: 18px; background: #fcfdfe; }
.mq-row { display: flex; align-items: flex-start; flex-wrap: wrap; gap: 2px 8px; padding: 9px 4px; font-size: 14px; line-height: 1.8; color: var(--text); border-bottom: 1px dashed var(--border); cursor: pointer; }
.mq-row:last-child { border-bottom: none; }
.mq-row:hover { background: var(--primary-light); }
.mq-row.cur { background: var(--primary-light); }
.mq-no { flex: none; font-weight: 700; color: var(--primary-dark); }
.mq-stem { flex: 1 1 300px; min-width: 0; }
.mq-select { flex: none; margin-left: auto; align-self: center; width: 48px; padding: 3px 4px; text-align: center; font: inherit; font-size: 12.5px; line-height: 1.4; color: var(--text-2); background: #fff; border: 1px solid var(--border); border-radius: 7px; cursor: pointer; transition: .12s; }
.mq-select:hover:not(:disabled) { border-color: var(--primary); }
.mq-select:focus { outline: none; border-color: var(--primary); box-shadow: 0 0 0 2px var(--primary-light); }
.mq-select.done { color: var(--primary-dark); border-color: var(--primary); background: var(--primary-light); font-weight: 600; }
.mq-select.right { color: var(--green); border-color: var(--green); background: var(--green-light); }
.mq-select.wrong { color: var(--red); border-color: var(--red); background: var(--red-light); }
.mq-select:disabled { cursor: default; opacity: .9; }
.mq-exp { flex: 1 1 100%; display: block; font-size: 12.5px; color: var(--text-2); line-height: 1.6; margin-top: 2px; }
.passage :deep(.para) { cursor: pointer; }
.passage :deep(.para:hover) { background: #eef4ff; }
.passage.trans { color: var(--text-2); background: #f8fafc; border-style: dashed; }
.passage.script { color: var(--text-2); background: #f8fafc; border-style: dashed; }
.writing-box { width: 100%; min-height: 150px; border: 1px solid var(--border); border-radius: 8px; padding: 12px 14px; font-size: 14px; line-height: 1.7; color: var(--text); resize: vertical; background: #fcfdfe; }
.writing-box:focus { outline: none; border-color: var(--primary); }
.writing-prompt { font-size: 14px; color: #374151; background: var(--primary-light); border-radius: 8px; padding: 12px 16px; margin-bottom: 12px; white-space: pre-wrap; }
.trans-cn { font-size: 14.5px; line-height: 1.9; color: #374151; border: 1px solid var(--border); border-radius: 8px; padding: 14px 16px; margin-bottom: 12px; background: #fcfdfe; white-space: pre-wrap; }
.explain, .ref-group, .ai-grade { display: block; }
.subj-answer-head { margin: 4px 0 8px; }
.subj-card.q-card .writing-box { margin-bottom: 0; }
.side { position: sticky; top: 100px; min-width: 0; width: auto; z-index: 50; background: #fff; border: 1px solid var(--border); border-radius: 10px; box-shadow: var(--shadow); padding: 20px; display: flex; flex-direction: column; gap: 20px; }
/* 考试流程导航：左侧栏内 sticky 固定，随试卷滚动 */
.part-nav { position: sticky; top: 100px; margin: 0 -20px 0 -36.5px; display: flex; flex-direction: column; align-items: stretch; gap: 10px; z-index: 50; background: #fff; border: 1px solid var(--border); border-radius: 10px; padding: 10px 12px; box-shadow: var(--shadow); }
.part-nav .pn { display: flex; flex-direction: column; gap: 1px; text-align: left; cursor: pointer; color: var(--text-3); transition: color .15s; }
.part-nav .pn b { font-size: 14px; font-weight: 600; }
.part-nav .pn span { font-size: 14px; line-height: 1.35; }
.part-nav .pn:hover { color: var(--primary-dark); }
.part-nav .pn.active { color: var(--primary-dark); }
.part-nav .pn.active b, .part-nav .pn.active span { font-weight: 700; }
.warntip { background: var(--amber-light); border-radius: 8px; padding: 12px; font-size: 12px; color: #92400e; line-height: 1.6; }
.warntip b { font-weight: 700; }
.modal { position: fixed; inset: 0; background: rgba(15, 23, 42, .5); display: none; align-items: center; justify-content: center; z-index: 120; padding: 20px; }
.modal.show { display: flex; }
.box { background: #fff; border-radius: 14px; max-width: 420px; width: 100%; padding: 28px; text-align: center; }
.box h3 { font-size: 18px; margin-bottom: 6px; }
.big { font-size: 52px; font-weight: 800; color: var(--primary-dark); line-height: 1.1; margin: 10px 0; }
.big small { font-size: 16px; color: var(--text-3); font-weight: 400; }
.rows { text-align: left; font-size: 14px; border-top: 1px solid var(--border); margin-top: 16px; padding-top: 14px; display: grid; gap: 8px; }
.rows .r { display: flex; justify-content: space-between; }
.acts { display: flex; gap: 10px; margin-top: 22px; }
.acts .btn { flex: 1; }
@media (max-width: 1270px) { .exam-layout { grid-template-columns: minmax(0, 1fr) 280px; } .part-nav { display: none; } }
@media (max-width: 960px) {
  .exam-layout { grid-template-columns: 1fr; }
  .side { position: static; }
  .exam-head .t { margin-right: 0; }
  /* 窄屏控制条：隐藏次要文案，保证左上退出全屏 + 右上倒计时/交卷不挤 */
  .ctrl-bar { gap: 8px; }
  .ctrl-bar .lbl, .ctrl-hint { display: none; }
}
</style>
