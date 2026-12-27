<script setup lang="ts">
definePageMeta({
  middleware: ['mobile-home-carousel']
});

const { $isMobile } = useNuxtApp();

const route = useRoute();
const sid = route.query.sid;

if (sid) {
  const token = useCookie("sid", {
    maxAge: 60 * 60 * 24 * 7
  })
  token.value = sid as string;
}

// 设备判断保持响应式：Telegram 小程序客户端在 hydration 后会强制切换为移动端
const isMobile = computed(() => $isMobile());
const MobileHomeView = defineAsyncComponent(() => import("~/components/mobile/home/index.vue"));
const DesktopHomeView = defineAsyncComponent(() => import("~/components/desktop/home/index.vue"));
</script>

<template>
  <div :class="{ 'mobile-page-body': isMobile }">
    <component :is="isMobile ? MobileHomeView : DesktopHomeView"/>
  </div>
</template>

<style scoped>

</style>
