<script setup lang="ts">
definePageMeta({ middleware: 'feature-enabled', mobilePageTitle: 'API对接' });

const { $isMobile, $isDesktop, $isTablet } = useNuxtApp();
</script>

<template>
  <desktop-user-api v-if="$isDesktop() || $isTablet()"/>
  <div v-else-if="$isMobile()" class="mobile-page-body">
    <mobile-user-api/>
  </div>
</template>

<style scoped lang="less">
</style>
