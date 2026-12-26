<script setup lang="ts">
definePageMeta({ mobilePageTitle: '个人资料' });

const { $isMobile, $isDesktop, $isTablet } = useNuxtApp();
</script>

<template>
  <desktop-user-profile v-if="$isDesktop() || $isTablet()"/>
  <div v-else-if="$isMobile()" class="mobile-page-body">
    <mobile-user-profile/>
  </div>
</template>

<style scoped lang="less">
</style>
