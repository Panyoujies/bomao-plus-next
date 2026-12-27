<script setup lang="ts">
definePageMeta({ middleware: 'feature-enabled', mobilePageTitle: '邀请返利' });

const { $isMobile, $isDesktop, $isTablet } = useNuxtApp();
</script>

<template>
  <desktop-user-spread v-if="$isDesktop() || $isTablet()"/>
  <div v-else-if="$isMobile()" class="mobile-page-body">
    <mobile-user-spread/>
  </div>
</template>

<style scoped lang="less">
</style>
