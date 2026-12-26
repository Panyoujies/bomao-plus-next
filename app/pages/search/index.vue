<script setup lang="ts">
definePageMeta({ mobilePageTitle: '搜索商品' });

const { $isMobile } = useNuxtApp();
if (!$isMobile()) {
  await navigateTo('/', { replace: true });
}
</script>

<template>
  <div v-if="$isMobile()" class="mobile-page-body">
    <mobile-search/>
  </div>
</template>

<style scoped lang="less"></style>
