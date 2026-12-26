<script setup lang="ts">
definePageMeta({
  mobilePageTitle: '我的优惠券'
});

const { $isMobile, $isDesktop, $isTablet } = useNuxtApp();
</script>

<template>
  <desktop-user-coupons v-if="$isDesktop() || $isTablet()"/>
  <div v-else-if="$isMobile()" class="mobile-page-body">
    <mobile-user-coupons/>
  </div>
</template>
