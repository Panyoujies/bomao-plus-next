<script setup lang="ts">
const { $isMobile, $isDesktop, $isTablet } = useNuxtApp();
</script>

<template>
  <div class="mobile-page-body">
    <desktop-blog v-if="$isDesktop() || $isTablet()"/>
    <mobile-blog v-if="$isMobile()"/>
  </div>
</template>

<style scoped lang="less">

</style>
