<script setup>
const props = defineProps({
  groups: { type: Array, default: () => [] },
  sel: { type: Object, default: () => ({}) },
  current: { type: Number, default: 0 }
})
defineEmits(['pick', 'pickSubjective', 'fill'])
</script>

<template>
  <div>
    <div v-for="(g, gi) in groups" :key="gi" class="group">
      <h4>{{ g.title }}<template v-if="g.type === 'objective'">（{{ (g.numbers || []).length }} 题）</template></h4>
      <div v-if="g.type === 'subjective'" class="subj-row">
        <button class="subj-btn" :class="{ done: !!g.done, cur: !!g.cur }" @click="$emit('pickSubjective', g.key)">{{ g.label }}</button>
      </div>
      <div v-else-if="g.type === 'fill'" class="fill-list">
        <div v-for="n in g.numbers" :key="n" class="fill-row">
          <button class="fill-no" :class="{ done: !!sel[n], cur: current === n }" @click="$emit('pick', n)">{{ n }}</button>
          <input
            class="fill-input"
            :value="(sel[n] || '').toString()"
            maxlength="3"
            @input="$emit('fill', { n, v: $event.target.value })"
          />
        </div>
      </div>
      <div v-else class="sheet-grid">
        <button
          v-for="n in g.numbers" :key="n"
          :class="{ done: !!sel[n], cur: current === n }"
          @click="$emit('pick', n)"
        >{{ n }}</button>
      </div>
    </div>
    <div class="sheet-legend">
      <span><i style="background: var(--primary)"></i>当前</span>
      <span><i style="background: #bfdbfe"></i>已作答</span>
      <span><i style="background: #fff; border: 1px solid var(--border)"></i>未作答</span>
    </div>
  </div>
</template>

<style scoped>
.group { margin-bottom: 16px; }
.group:last-of-type { margin-bottom: 0; }
h4 { font-size: 13px; color: var(--text-2); font-weight: 500; margin-bottom: 12px; }
.sheet-grid { display: grid; grid-template-columns: repeat(6, 1fr); gap: 7px; }
.sheet-grid button { aspect-ratio: 1; border: 1px solid var(--border); background: #fff; border-radius: 6px; font-size: 12px; color: var(--text-2); font-variant-numeric: tabular-nums; }
.sheet-grid button.done { background: var(--primary); border-color: var(--primary); color: #fff; font-weight: 600; }
.sheet-grid button.cur { background: var(--primary-dark); border-color: var(--primary-dark); color: #fff; font-weight: 700; box-shadow: 0 0 0 2px #fff, 0 0 0 4px var(--primary); }
.subj-row { display: flex; }
.subj-btn { flex: 1; border: 1px solid var(--border); background: #fff; border-radius: 6px; padding: 10px; font-size: 13px; color: var(--text-2); cursor: pointer; }
.subj-btn.done { background: var(--primary); border-color: var(--primary); color: #fff; font-weight: 600; }
.subj-btn.cur { background: var(--primary-dark); border-color: var(--primary-dark); color: #fff; font-weight: 700; box-shadow: 0 0 0 2px #fff, 0 0 0 4px var(--primary); }
.sheet-legend { display: flex; gap: 12px; font-size: 12px; color: var(--text-3); margin-top: 12px; }
.fill-list { display: grid; grid-template-columns: repeat(3, 1fr); gap: 7px 10px; }
.fill-row { display: flex; align-items: center; gap: 6px; min-width: 0; }
.fill-no { flex: none; width: 24px; height: 24px; border: 1px solid var(--border); background: #fff; border-radius: 5px; font-size: 11px; color: var(--text-2); font-variant-numeric: tabular-nums; }
.fill-no.done { background: var(--primary); border-color: var(--primary); color: #fff; font-weight: 600; }
.fill-no.cur { background: var(--primary-dark); border-color: var(--primary-dark); color: #fff; font-weight: 700; }
.fill-input { width: 3.4em; height: 24px; min-width: 0; border: 1px solid var(--border); border-radius: 5px; text-align: center; text-transform: uppercase; font-size: 13px; letter-spacing: 2px; color: var(--text-1); padding: 0; }
.fill-input:focus { outline: none; border-color: var(--primary); }
.sheet-legend i { width: 10px; height: 10px; border-radius: 3px; display: inline-block; margin-right: 4px; vertical-align: -1px; }
</style>
