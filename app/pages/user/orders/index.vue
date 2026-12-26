<script setup lang="ts">
definePageMeta({ mobilePageTitle: '我的订单' });

const { $isMobile, $isDesktop, $isTablet } = useNuxtApp();
</script>

<template>
  <desktop-user-orders v-if="$isDesktop() || $isTablet()"/>
  <div v-else-if="$isMobile()" class="mobile-page-body">
    <mobile-user-orders/>
  </div>
</template>

<style scoped lang="less">
</style>
