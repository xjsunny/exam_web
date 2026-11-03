<script setup>
// q: { seq, type, stem, options, answer, explanation, score }
// options: 归一化后的有效选项 [{ letter, text }]，由父级按题型（choice/fill_blank/statement_match）注入
const props = defineProps({
  q: { type: Object, required: true },
  options: { type: Array, default: () => [] },
  selected: { type: String, default: '' },
  graded: { type: Boolean, default: false }
})
const emit = defineEmits(['select'])

function optClass(letter) {
  const set = ['opt']
  if (props.selected === letter) set.push('sel')
  if (props.graded) {
    if (letter === props.q.answer) set.push('right')
    else if (props.selected === letter) set.push('wrong')
  }
  return set.join(' ')
}
</script>

<template>
  <div class="q-item" :id="'q-' + q.seq">
    <div v-if="q.stem" class="q-stem"><span class="num">{{ q.seq }}.</span><span v-html="q.stem"></span></div>

    <div class="opts" :class="{ 'no-stem': !q.stem }">
      <span v-if="!q.stem" class="num">{{ q.seq }}.</span>
      <div
        v-for="o in options" :key="o.letter"
        class="opt" :class="optClass(o.letter)"
        @click="$emit('select', o.letter)"
      >
        <span class="letter">{{ o.letter }}</span><span class="opt-text">{{ o.text }}</span>
      </div>
    </div>

    <div v-if="graded" class="verdict">
      <template v-if="selected === q.answer"><b>✓ 正确</b></template>
      <template v-else>你的答案 <s>{{ selected || '（未作答）' }}</s> · 正确 <b>{{ q.answer }}</b></template>
    </div>

    <div v-if="graded && q.explanation && q.explanation.length" class="explain">
      <div v-for="(b, i) in q.explanation" :key="i" class="explain-block">
        <span class="explain-label">{{ b.label }}</span>
        <span class="explain-text">{{ b.text }}</span>
      </div>
    </div>
  </div>
</template>

<style scoped>
.q-item { margin-bottom: 32px; }
.q-item:last-child { margin-bottom: 0; }
.q-stem { font-size: 15px; font-weight: 500; margin-bottom: 9px; }
.q-stem .num { color: var(--primary-dark); font-weight: 700; margin-right: 6px; }
.opts { display: grid; gap: 8px; }
/* 无题干（听力）：题号与选项 A 同行，选项整体右移一列 */
.opts.no-stem { grid-template-columns: auto 1fr; align-items: start; }
.opts.no-stem .num { color: var(--primary-dark); font-weight: 700; line-height: 44px; }
.opts.no-stem .opt { grid-column: 2; }
.opt { display: flex; align-items: flex-start; gap: 10px; border: 1px solid var(--border); border-radius: 8px; padding: 10px 14px; font-size: 14px; color: var(--text-2); cursor: pointer; transition: .12s; }
.opt:hover { border-color: #bfdbfe; background: #f8fbff; }
.opt .letter { width: 22px; height: 22px; border-radius: 50%; border: 1px solid var(--border); display: flex; align-items: center; justify-content: center; font-size: 12px; flex-shrink: 0; color: var(--text-3); }
.opt.sel { border-color: var(--primary); background: var(--primary-light); color: var(--text); }
.opt.sel .letter { background: var(--primary); border-color: var(--primary); color: #fff; font-weight: 600; }
.opt.right { border-color: var(--green); background: var(--green-light); }
.opt.right .letter { background: var(--green); border-color: var(--green); color: #fff; }
.opt.wrong { border-color: var(--red); background: var(--red-light); }
.opt.wrong .letter { background: var(--red); border-color: var(--red); color: #fff; }
.verdict { font-size: 12px; margin-top: 6px; }
.verdict b { color: var(--green); }
.verdict s { color: var(--red); }
.explain { margin-top: 10px; border-top: 1px dashed var(--border); padding-top: 8px; display: grid; gap: 6px; }
.explain-block { font-size: 13px; line-height: 1.7; color: var(--text-2); }
.explain-label { display: inline-block; font-weight: 600; color: var(--primary-dark); background: var(--primary-light); border-radius: 4px; padding: 1px 7px; margin-right: 8px; font-size: 12px; }
.explain-text { white-space: pre-wrap; }
</style>
