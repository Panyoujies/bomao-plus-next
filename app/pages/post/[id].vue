<script setup lang="ts">
definePageMeta({
  mobilePageTitle: '文章详情',
  mobilePageBack: '/blog'
});

const { $isMobile, $isDesktop, $isTablet } = useNuxtApp();
const route = useRoute();

/** 路由参数是字符串，转为数字后再传给文章组件，避免 prop 类型告警 */
const articleId = computed(() => {
  const value = route.params.id;
  return Number(Array.isArray(value) ? value[0] : value);
});
</script>

<template>
  <div class="mobile-page-body">
    <desktop-blog-post v-if="$isDesktop() || $isTablet()" :article-id="articleId"/>
    <mobile-blog-post v-if="$isMobile()" :article-id="articleId"/>
  </div>
</template>

<style scoped lang="less">

</style>
