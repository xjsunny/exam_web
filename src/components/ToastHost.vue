<script setup>
import { useToast } from '@/composables/useToast'
const { toasts } = useToast()
</script>

<template>
  <div class="toast-host">
    <TransitionGroup name="toast">
      <div v-for="t in toasts" :key="t.id" class="toast-item">{{ t.msg }}</div>
    </TransitionGroup>
  </div>
</template>

<style scoped>
.toast-leave-to { opacity: 0; transform: translateY(8px); }
.toast-move, .toast-enter-active, .toast-leave-active { transition: all .25s ease; }
</style>
