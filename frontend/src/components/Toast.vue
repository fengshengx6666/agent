<script setup>
const props = defineProps({
  visible: { type: Boolean, default: false },
  text: { type: String, default: '' }
})
</script>

<template>
  <transition name="fade">
    <div v-if="visible" class="toast">{{ text }}</div>
  </transition>
</template>

<style scoped>
.fade-enter-active, .fade-leave-active { transition: opacity .2s; }
.fade-enter-from, .fade-leave-to { opacity: 0; }
</style>
