<script setup lang="ts">
definePageMeta({
  mobilePageTitle: '商品详情',
  hideMobileTabbar: true
});

const { $isMobile, $isDesktop, $isTablet } = useNuxtApp();
const { params } = useRoute();

const route = useRoute();
const sid = route.query.sid;

if (sid) {
  const token = useCookie("sid", {
    maxAge: 60 * 60 * 24 * 7
  })
  token.value = sid as string;
}

const uniqueLink = computed(() => {
  const value = params.uniqueLink;
  return String(Array.isArray(value) ? value[0] : value ?? '');
});
</script>

<template>
  <div class="mobile-page-body">
    <desktop-product v-if="$isDesktop() || $isTablet()" :unique-link="uniqueLink"/>
    <mobile-product v-if="$isMobile()" :unique-link="uniqueLink"/>
  </div>
</template>

<style scoped lang="less">

</style>
