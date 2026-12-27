<script setup lang="ts">
definePageMeta({
  middleware: ['mobile-user-header']
});

const { $isMobile } = useNuxtApp();

if (!$isMobile()) {
  await navigateTo('/user/orders', { replace: true });
}
</script>

<template>
  <div v-if="$isMobile()" class="mobile-page-body">
    <mobile-user/>
  </div>
</template>

<style scoped lang="less">
</style>
