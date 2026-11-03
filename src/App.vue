<script setup>
import SiteNav from '@/components/SiteNav.vue'
import AuthDialog from '@/components/AuthDialog.vue'
import ToastHost from '@/components/ToastHost.vue'
</script>

<template>
  <SiteNav />
  <main>
    <RouterView v-slot="{ Component }">
      <Transition name="fade" mode="out-in">
        <component :is="Component" />
      </Transition>
    </RouterView>
  </main>
  <AuthDialog />
  <ToastHost />
</template>

<style scoped>
.fade-enter-active, .fade-leave-active { transition: opacity .18s ease; }
.fade-enter-from, .fade-leave-to { opacity: 0; }
</style>
