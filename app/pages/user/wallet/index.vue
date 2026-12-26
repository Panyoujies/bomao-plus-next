<script setup lang="ts">
definePageMeta({ mobilePageTitle: '我的钱包' });

const { $isMobile, $isDesktop, $isTablet } = useNuxtApp();
</script>

<template>
  <desktop-user-wallet v-if="$isDesktop() || $isTablet()"/>
  <div v-else-if="$isMobile()" class="mobile-page-body">
    <mobile-user-wallet/>
  </div>
</template>

<style scoped lang="less">
</style>
