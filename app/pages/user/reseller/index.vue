<script setup lang="ts">
definePageMeta({ middleware: 'feature-enabled', mobilePageTitle: '分销中心' });

const { $isMobile, $isDesktop, $isTablet } = useNuxtApp();
</script>

<template>
  <desktop-user-reseller v-if="$isDesktop() || $isTablet()"/>
  <div v-else-if="$isMobile()" class="mobile-page-body">
    <mobile-user-reseller/>
  </div>
</template>

<style scoped lang="less">
</style>
