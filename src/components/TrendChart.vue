<script setup>
import { computed } from 'vue'

const props = defineProps({
  points: { type: Array, default: () => [] }, // [{ d, s }]
  min: { type: Number, default: 350 },
  max: { type: Number, default: 650 },
  passLine: { type: Number, default: 425 }
})

const W = 560, H = 180, X0 = 40, X1 = 540, Y0 = 30, Y1 = 150

function yOf(v) {
  const r = (Math.min(Math.max(v, props.min), props.max) - props.min) / (props.max - props.min)
  return Y1 - r * (Y1 - Y0)
}

const pts = computed(() => {
  const n = props.points.length
  return props.points.map((p, i) => {
    const x = n <= 1 ? X0 : X0 + (i * (X1 - X0)) / (n - 1)
    return { ...p, x, y: yOf(p.s), last: i === n - 1 }
  })
})

// 辅助刻度按传入的 min/max 动态计算，避免首页用 0~710 分制时仍标 450/550
const ticks = computed(() => {
  const span = props.max - props.min
  return [1 / 3, 2 / 3].map((r) => ({ v: Math.round(props.min + span * r), y: Y1 - r * (Y1 - Y0) }))
})

const polyline = computed(() => pts.value.map((p) => `${p.x.toFixed(0)},${p.y.toFixed(0)}`).join(' '))
</script>

<template>
  <svg :viewBox="`0 0 ${W} ${H}`" style="width: 100%">
    <line :x1="X0" :y1="Y1" :x2="X1" :y2="Y1" stroke="#e5e9f0" />
    <line v-for="t in ticks" :key="'l' + t.v" :x1="X0" :y1="t.y" :x2="X1" :y2="t.y" stroke="#eef1f6" stroke-dasharray="4 4" />
    <line :x1="X0" :y1="Y0" :x2="X1" :y2="Y0" stroke="#eef1f6" stroke-dasharray="4 4" />
    <text x="10" :y="Y1 + 4" font-size="11" fill="#9ca3af">{{ min }}</text>
    <text v-for="t in ticks" :key="'t' + t.v" x="10" :y="t.y + 4" font-size="11" fill="#9ca3af">{{ t.v }}</text>
    <text x="10" :y="Y0 + 4" font-size="11" fill="#9ca3af">{{ max }}</text>
    <polyline :points="polyline" fill="none" stroke="#60a5fa" stroke-width="2.5" stroke-linecap="round" />
    <g fill="#60a5fa">
      <circle v-for="(p, i) in pts" :key="'c' + i" :cx="p.x" :cy="p.y" :r="p.last ? 5 : 4" />
    </g>
    <line :x1="X0" :y1="yOf(passLine)" :x2="X1" :y2="yOf(passLine)" stroke="#16a34a" stroke-dasharray="6 4" opacity=".55" />
    <text :x="450" :y="yOf(passLine) - 6" font-size="11" fill="#16a34a">{{ passLine }} 及格线</text>
    <text
      v-for="(p, i) in pts" :key="'v' + i"
      :x="p.x" :y="p.y - 12" font-size="11" fill="#1f2937" font-weight="600" text-anchor="middle"
      :opacity="p.last ? 1 : 0"
    >{{ p.s }}</text>
  </svg>
  <div class="xlabels">
    <span v-for="(p, i) in pts" :key="'x' + i">{{ p.d }}</span>
  </div>
</template>

<style scoped>
.xlabels { display: flex; justify-content: space-between; font-size: 11px; color: #9ca3af; padding: 0 8px; }
</style>
