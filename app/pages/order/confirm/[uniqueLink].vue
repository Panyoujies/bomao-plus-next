<script setup lang="ts">
definePageMeta({
  mobilePageTitle: '确认订单',
  hideMobileTabbar: true
});

const { $isMobile } = useNuxtApp();
const route = useRoute();

const uniqueLink = computed(() => {
  const value = route.params.uniqueLink;
  return String(Array.isArray(value) ? value[0] : value ?? '');
});

if (!$isMobile()) {
  await navigateTo(
    { path: `/product/${encodeURIComponent(uniqueLink.value)}` },
    { replace: true }
  );
}
</script>

<template>
  <div class="mobile-page-body">
    <mobile-order-confirm v-if="$isMobile()" :unique-link="uniqueLink"/>
  </div>
</template>

<style scoped lang="less">

</style>
