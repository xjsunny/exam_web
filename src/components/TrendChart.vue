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

const polyline = computed(() => pts.value.map((p) => `${p.x.toFixed(0)},${p.y.toFixed(0)}`).join(' '))
</script>

<template>
  <svg :viewBox="`0 0 ${W} ${H}`" style="width: 100%">
    <line :x1="X0" :y1="Y1" :x2="X1" :y2="Y1" stroke="#e5e9f0" />
    <line :x1="X0" :y1="110" :x2="X1" :y2="110" stroke="#eef1f6" stroke-dasharray="4 4" />
    <line :x1="X0" :y1="70" :x2="X1" :y2="70" stroke="#eef1f6" stroke-dasharray="4 4" />
    <line :x1="X0" :y1="Y0" :x2="X1" :y2="Y0" stroke="#eef1f6" stroke-dasharray="4 4" />
    <text x="10" :y="Y1 + 4" font-size="11" fill="#9ca3af">{{ min }}</text>
    <text x="10" y="114" font-size="11" fill="#9ca3af">450</text>
    <text x="10" y="74" font-size="11" fill="#9ca3af">550</text>
    <text x="10" :y="Y0 + 4" font-size="11" fill="#9ca3af">{{ max }}</text>
    <polyline :points="polyline" fill="none" stroke="#60a5fa" stroke-width="2.5" stroke-linecap="round" />
    <g fill="#60a5fa">
      <circle v-for="p in pts" :key="p.d" :cx="p.x" :cy="p.y" :r="p.last ? 5 : 4" />
    </g>
    <line :x1="X0" :y1="yOf(passLine)" :x2="X1" :y2="yOf(passLine)" stroke="#16a34a" stroke-dasharray="6 4" opacity=".55" />
    <text :x="450" :y="yOf(passLine) - 6" font-size="11" fill="#16a34a">{{ passLine }} 及格线</text>
    <text
      v-for="p in pts" :key="'v' + p.d"
      :x="p.x" :y="p.y - 12" font-size="11" fill="#1f2937" font-weight="600" text-anchor="middle"
      :opacity="p.last ? 1 : 0"
    >{{ p.s }}</text>
  </svg>
  <div class="xlabels">
    <span v-for="p in pts" :key="'x' + p.d">{{ p.d }}</span>
  </div>
</template>

<style scoped>
.xlabels { display: flex; justify-content: space-between; font-size: 11px; color: #9ca3af; padding: 0 8px; }
</style>
