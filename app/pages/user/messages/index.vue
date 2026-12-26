<script setup lang="ts">
definePageMeta({ mobilePageTitle: '我的消息' });

const { $isMobile, $isDesktop, $isTablet } = useNuxtApp();
</script>

<template>
  <desktop-user-message v-if="$isDesktop() || $isTablet()"/>
  <div v-else-if="$isMobile()" class="mobile-page-body">
    <mobile-user-message/>
  </div>
</template>

<style scoped lang="less">
</style>
