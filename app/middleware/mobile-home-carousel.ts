import {
  fetchMobileHomeCarousels,
  hasDisplayableMobileCarousel,
  MOBILE_HOME_CAROUSEL_AVAILABLE_KEY,
  MOBILE_HOME_CAROUSEL_KEY
} from '~/composables/useMobileHomeCarousel';

/**
 * 移动端首页轮播图作为 header 背景，进入首页前预取数据并标记是否有可用轮播，
 * 让布局层可以同步决定 header 高度，避免 SSR 首屏闪烁；未配置轮播时显示基础 header。
 */
export default defineNuxtRouteMiddleware(async (to) => {
  const { $isMobile } = useNuxtApp();
  if (!$isMobile()) {
    return;
  }
  const available = useState<boolean>(
    MOBILE_HOME_CAROUSEL_AVAILABLE_KEY,
    () => false
  );
  if (to.path !== '/' && to.path !== '') {
    available.value = false;
    return;
  }
  const { data } = await useAsyncData(
    MOBILE_HOME_CAROUSEL_KEY,
    fetchMobileHomeCarousels
  );
  const items = data.value ?? [];
  available.value = hasDisplayableMobileCarousel(items);
});
