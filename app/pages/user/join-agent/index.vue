<script setup lang="ts">
definePageMeta({ middleware: 'feature-enabled', mobilePageTitle: '我的会员' });

const { $isMobile, $isDesktop, $isTablet } = useNuxtApp();
</script>

<template>
  <desktop-user-join-agent v-if="$isDesktop() || $isTablet()"/>
  <div v-else-if="$isMobile()" class="mobile-page-body">
    <mobile-user-join-agent/>
  </div>
</template>

<style scoped lang="less">
</style>
