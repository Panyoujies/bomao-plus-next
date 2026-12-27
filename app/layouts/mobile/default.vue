<script setup lang="ts">
// themeVars 内的值会被转换成对应 CSS 变量
// 比如 sliderBarHeight 会转换成 `--van-slider-bar-height`
import {NConfigProvider, lightTheme, darkTheme, type LayoutInst, zhCN, dateZhCN} from 'naive-ui';
import { theme as antdTheme } from 'ant-design-vue';
import { Crisp } from "crisp-sdk-web";
import {useSettingStore} from "~/store/useSettingStore";
import type {StoreSetting} from "~/api/settings/store-setting/model";
import antZhCN from "ant-design-vue/es/locale/zh_CN";
import {useDarkModeStore} from "~/store/useDarkModeStore";
import {mixHexColor} from "~/utils/theme-color";
import {useThemeToggle} from "~/composables/useThemeToggle";
import { fetchMobileHomeCarousels, hasDisplayableMobileCarousel } from "~/composables/useMobileHomeCarousel";
import {
  clearMobileInitialScrollOffset,
  encodeMobileScrollCookie,
  MOBILE_INITIAL_SCROLL_STATE_KEY,
  MOBILE_SCROLL_COOKIE,
  parseMobileScrollCookie
} from '~/utils/mobile-scroll-cookie';

const setting = useSettingStore().setting as StoreSetting;
const darkModeStore = useDarkModeStore();
const isDark = computed(() => darkModeStore.isDark);
const { toggleTheme } = useThemeToggle();
const primaryColor = usePrimaryColor();
const naiveTheme = computed(() => (isDark.value ? darkTheme : lightTheme));
const themeConfig = computed(() => ({
  algorithm: isDark.value ? antdTheme.darkAlgorithm : antdTheme.defaultAlgorithm,
  token: {
    colorPrimary: primaryColor.value,
    ...(isDark.value
      ? {
          colorBgBase: '#1e1f22',
          colorBgLayout: '#1e1f22',
          colorBgContainer: '#2b2b2b',
          colorBgElevated: '#3c3f41',
          colorBorder: '#45494a',
          colorBorderSecondary: '#3c3f41',
          colorText: '#a9b7c6',
          colorTextSecondary: '#9da9b5',
          colorTextTertiary: '#808080',
          colorFillAlter: '#313335'
        }
      : {})
  }
}));

const contentRef = ref<LayoutInst | null>(null);
const route = useRoute();
const router = useRouter();
const TABBAR_HEIGHT = 70;
const MOBILE_HEADER_HEIGHT = 56;
const HOME_HEADER_HEIGHT = 200;
const HOME_HEADER_COLLAPSE_DISTANCE = HOME_HEADER_HEIGHT - 55;
const USER_HEADER_EXPANDED_HEIGHT = 262;
const USER_HEADER_COLLAPSE_DISTANCE = USER_HEADER_EXPANDED_HEIGHT - 55;
const BACK_TO_TOP_THRESHOLD = 320;
const scrollCookie = useCookie<string | null>(MOBILE_SCROLL_COOKIE);
const initialPageScrollTop = parseMobileScrollCookie(
  scrollCookie.value,
  route.fullPath
);
// 必须用响应式状态保存首屏补偿偏移：Vue 每次重新渲染都会重新应用动态 style，
// 如果继续绑定静态初值，在清掉偏移后切路由会再次把旧偏移套到新页面上。
const initialScrollOffset = useState<number>(
  MOBILE_INITIAL_SCROLL_STATE_KEY,
  () => initialPageScrollTop
);
const initialShellStyle = computed<Record<string, string>>(() => ({
  '--mobile-initial-scroll': `${Math.max(0, initialScrollOffset.value)}px`
}));
const clearInitialScrollOffset = () => {
  initialScrollOffset.value = 0;
  clearMobileInitialScrollOffset();
};

// 文本公告模式使用普通 header，图片模式由 mobile-common-header 渲染轮播背景
const isTextNoticeHome = computed(() => Number(setting.homeCarouselMode) === 1);
const isHome = computed(() => route.path === '/' || route.path === '');
const isMobileUserCenter = computed(
  () => route.path === '/user' || route.path === '/user/'
);
const hasMobileHomeCarousel = useState<boolean>(
  'mobile-home-carousel-available',
  () => false
);
const showHomeCarouselHeader = computed(
  () => isHome.value && hasMobileHomeCarousel.value && !isTextNoticeHome.value
);
const mobilePageTitle = computed(() => {
  const title = route.meta.mobilePageTitle;
  return typeof title === 'string' ? title : '';
});
const mobilePageBack = computed(() => {
  const back = route.meta.mobilePageBack;
  if (typeof back === 'string' && back) {
    return back;
  }
  if (route.path.startsWith('/order/confirm/')) {
    const link = route.params.uniqueLink;
    const value = Array.isArray(link) ? link[0] : link;
    if (value) {
      return `/product/${encodeURIComponent(String(value))}`;
    }
  }
  return route.path.startsWith('/user') ? '/user' : '/';
});
const hideMobileTabbar = computed(() => route.meta.hideMobileTabbar === true);
const currentHeaderHeight = computed(() => {
  if (showHomeCarouselHeader.value) {
    return HOME_HEADER_HEIGHT;
  }
  if (isMobileUserCenter.value) {
    return USER_HEADER_EXPANDED_HEIGHT;
  }
  return MOBILE_HEADER_HEIGHT;
});
const contentPaddingTop = computed(() => currentHeaderHeight.value);
const headerStageRef = ref<HTMLElement | null>(null);
const initialHeaderCollapseDistance = showHomeCarouselHeader.value
  ? HOME_HEADER_COLLAPSE_DISTANCE
  : isMobileUserCenter.value
    ? USER_HEADER_COLLAPSE_DISTANCE
    : 0;
const initialHeaderCollapse =
  initialHeaderCollapseDistance > 0 && initialPageScrollTop > 0
    ? Math.min(initialHeaderCollapseDistance, initialPageScrollTop)
    : 0;
// 头部收起状态同样使用响应式变量，让 Vue 重渲染时始终应用当前值而不是首屏初值。
const headerCollapsePx = ref(initialHeaderCollapse);
const headerProgress = ref(
  initialHeaderCollapseDistance > 0
    ? initialHeaderCollapse / initialHeaderCollapseDistance
    : 0
);
const headerStageStyle = computed<Record<string, string>>(() => ({
  '--mobile-header-collapse': `${headerCollapsePx.value}px`,
  '--mobile-header-progress': String(headerProgress.value)
}));

// 右下角悬浮按钮：无客服球时更贴近底部 tabbar，有客服球时向上错开 48px
const hasCrispFloat = computed(() => Number(setting.enableCrisp) === 1);
const themeFloatBottom = computed(() => (hasCrispFloat.value ? 133 : 85));
const backTopBottom = computed(() => (hasCrispFloat.value ? 181 : 133));

const getContentScroller = () =>
  document.querySelector<HTMLElement>(
    '.mobile-content-layout .n-layout-scroll-container'
  );
const setContentScrollTop = (top: number) => {
  contentRef.value?.scrollTo?.({ top });
  const scroller = getContentScroller();
  if (scroller) {
    scroller.scrollTop = top;
  }
};

const showBackTop = ref(false);
let backTopScroller: HTMLElement | null = null;

// 顶部透明 header 会让内容滚动到 header 下方；滚动容器本身从 0 开始，
// 这里用一条位于 header 与底部 tabbar 之间的自定义滚动条替代原生滚动条。
const scrollbarThumbHeight = ref(0);
const scrollbarThumbTop = ref(0);
const scrollbarTrackHeight = ref(0);
const scrollbarDragging = ref(false);
let scrollbarResizeObserver: ResizeObserver | null = null;
let scrollbarMutationObserver: MutationObserver | null = null;
let scrollbarRaf: number | null = null;
let stopScrollbarDrag: (() => void) | null = null;
const footerHeight = ref(TABBAR_HEIGHT + 1);

const updateScrollbarMetrics = () => {
  const scroller = getContentScroller();
  if (!scroller) {
    scrollbarThumbHeight.value = 0;
    scrollbarThumbTop.value = 0;
    scrollbarTrackHeight.value = 0;
    return;
  }
  const viewportHeight = scroller.clientHeight;
  const headerHeight =
    headerStageRef.value?.offsetHeight || currentHeaderHeight.value;
  const shell = document.querySelector<HTMLElement>('.mobile-shell');
  shell?.style.setProperty('--mobile-scrollbar-top', `${headerHeight}px`);
  const visibleHeight = Math.max(
    0,
    viewportHeight - headerHeight - footerHeight.value
  );
  const trackHeight = visibleHeight;
  const maxScroll = Math.max(0, scroller.scrollHeight - scroller.clientHeight);
  scrollbarTrackHeight.value = trackHeight;
  if (maxScroll <= 1 || trackHeight <= 0) {
    scrollbarThumbHeight.value = 0;
    scrollbarThumbTop.value = 0;
    return;
  }
  const contentHeight = Math.max(
    0,
    scroller.scrollHeight - headerHeight - footerHeight.value
  );
  const ratio = Math.min(1, visibleHeight / Math.max(contentHeight, visibleHeight));
  const thumbHeight = Math.max(28, Math.round(trackHeight * ratio));
  const travel = Math.max(0, trackHeight - thumbHeight);
  scrollbarThumbHeight.value = thumbHeight;
  scrollbarThumbTop.value = Math.round((scroller.scrollTop / maxScroll) * travel);
};

const scheduleScrollbarMetrics = () => {
  if (scrollbarRaf !== null) return;
  scrollbarRaf = requestAnimationFrame(() => {
    scrollbarRaf = null;
    updateScrollbarMetrics();
  });
};

let restoringHeaderScrollTop = 0;

const applyHeaderCollapse = (scrollTop: number) => {
  const distance = showHomeCarouselHeader.value
    ? HOME_HEADER_COLLAPSE_DISTANCE
    : isMobileUserCenter.value
      ? USER_HEADER_COLLAPSE_DISTANCE
      : 0;
  if (!distance) {
    headerCollapsePx.value = 0;
    headerProgress.value = 0;
    return;
  }
  const collapse = Math.max(0, Math.min(distance, scrollTop));
  headerCollapsePx.value = collapse;
  headerProgress.value = collapse / distance;
};

const updateHomeHeaderScroll = () => {
  const scroller = getContentScroller();
  const scrollTop =
    restoringHeaderScrollTop > 0
      ? restoringHeaderScrollTop
      : (scroller?.scrollTop ?? 0);
  applyHeaderCollapse(scrollTop);
};

const updateBackTopVisibility = () => {
  const scroller = getContentScroller();
  showBackTop.value = !!scroller && scroller.scrollTop > BACK_TO_TOP_THRESHOLD;
  updateHomeHeaderScroll();
  updateScrollbarMetrics();
};

const bindScrollbarObservers = (scroller: HTMLElement) => {
  scrollbarResizeObserver?.disconnect();
  scrollbarMutationObserver?.disconnect();
  if (typeof ResizeObserver !== 'undefined') {
    scrollbarResizeObserver = new ResizeObserver(() => scheduleScrollbarMetrics());
    scrollbarResizeObserver.observe(scroller);
  }
  if (typeof MutationObserver !== 'undefined') {
    scrollbarMutationObserver = new MutationObserver(() => scheduleScrollbarMetrics());
    scrollbarMutationObserver.observe(scroller, { childList: true, subtree: true });
  }
};

const onScrollbarPointerDown = (event: PointerEvent) => {
  if (scrollbarThumbHeight.value <= 0 || scrollbarDragging.value) return;
  const scroller = getContentScroller();
  if (!scroller) return;
  event.preventDefault();
  event.stopPropagation();
  const maxScroll = Math.max(0, scroller.scrollHeight - scroller.clientHeight);
  const travel = Math.max(1, scrollbarTrackHeight.value - scrollbarThumbHeight.value);
  if (maxScroll <= 0) return;
  const startY = event.clientY;
  const startScrollTop = scroller.scrollTop;
  scrollbarDragging.value = true;
  const onMove = (moveEvent: PointerEvent) => {
    const delta = moveEvent.clientY - startY;
    const next = startScrollTop + (delta / travel) * maxScroll;
    scroller.scrollTop = Math.max(0, Math.min(maxScroll, next));
    updateScrollbarMetrics();
  };
  const onUp = () => {
    scrollbarDragging.value = false;
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', onUp);
    window.removeEventListener('pointercancel', onUp);
    stopScrollbarDrag = null;
  };
  stopScrollbarDrag = onUp;
  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp);
  window.addEventListener('pointercancel', onUp);
};

const bindBackTopScroller = () => {
  const scroller = getContentScroller();
  if (!scroller || scroller === backTopScroller) {
    updateBackTopVisibility();
    return;
  }
  backTopScroller?.removeEventListener('scroll', updateBackTopVisibility);
  backTopScroller = scroller;
  backTopScroller.addEventListener('scroll', updateBackTopVisibility, {
    passive: true
  });
  bindScrollbarObservers(scroller);
  updateBackTopVisibility();
  scheduleScrollbarMetrics();
};
const scrollToTop = () => {
  stopInitialScrollRestore();
  const scroller = getContentScroller();
  if (!scroller) return;
  scroller.scrollTo({ top: 0, behavior: 'smooth' });
  showBackTop.value = false;
};

const mobileRouteDirection = useState<'left-to-right' | 'right-to-left'>(
  'mobile-route-direction',
  () => 'right-to-left'
);
const leaveScrollTop = useState<number>('mobile-route-leave-scroll-top', () => 0);
const restoreScrollTop = useState<number>('mobile-route-restore-scroll-top', () => 0);
let pendingRestoreScrollTop = 0;

const getPageOffsetTop = (el: Element, scrollTop: number) => {
  let headerHeight = MOBILE_HEADER_HEIGHT;
  if (el.querySelector('.user-center')) {
    headerHeight = USER_HEADER_EXPANDED_HEIGHT;
  } else if (
    el.querySelector('.home-wrap') &&
    hasMobileHomeCarousel.value &&
    !isTextNoticeHome.value
  ) {
    headerHeight = HOME_HEADER_HEIGHT;
  }
  return headerHeight - scrollTop;
};
// 转场 enter 钩子执行时 Nuxt 的 useRoute() 仍指向旧路由（page:finish 后才同步），
// 这里读取 vue-router 的 currentRoute 判断目标页面，避免进入个人中心/首页时用错 header 高度。
const getEnterPageOffsetTop = (scrollTop: number) => {
  const path = router.currentRoute.value.path;
  let headerHeight = MOBILE_HEADER_HEIGHT;
  if (path === '/user' || path === '/user/') {
    headerHeight = USER_HEADER_EXPANDED_HEIGHT;
  } else if (
    (path === '/' || path === '') &&
    hasMobileHomeCarousel.value &&
    !isTextNoticeHome.value
  ) {
    headerHeight = HOME_HEADER_HEIGHT;
  }
  return headerHeight - scrollTop;
};
const mobilePageTransition = computed(() => ({
  name: mobileRouteDirection.value === 'left-to-right' ? 'ios-pop' : 'ios-push',
  // 覆盖全局 pageTransition 的 out-in，双页面同时执行 iOS 视差转场
  mode: 'default' as any,
  onBeforeLeave: (el: Element) => {
    // 保留旧页面离开时的滚动位置，避免切换瞬间跳回顶部
    if (el instanceof HTMLElement && leaveScrollTop.value > 0) {
      el.style.top = `${getPageOffsetTop(el, leaveScrollTop.value)}px`;
    }
  },
  onAfterLeave: (el: Element) => {
    if (el instanceof HTMLElement) {
      el.style.top = '';
    }
  },
  onBeforeEnter: (el: Element) => {
    pendingRestoreScrollTop = 0;
    const target = restoreScrollTop.value;
    if (!(el instanceof HTMLElement) || target <= 0) {
      restoringHeaderScrollTop = 0;
      applyHeaderCollapse(0);
      return;
    }
    // 返回时新进入的旧页面保持上次停留的滚动位置；首页轮播/个人中心 header 直接以对应收起状态进入
    pendingRestoreScrollTop = target;
    restoringHeaderScrollTop = target;
    el.style.top = `${getEnterPageOffsetTop(pendingRestoreScrollTop)}px`;
    applyHeaderCollapse(pendingRestoreScrollTop);
  },
  onAfterEnter: (el: Element) => {
    if (!(el instanceof HTMLElement)) {
      pendingRestoreScrollTop = 0;
      restoringHeaderScrollTop = 0;
      return;
    }
    el.style.top = '';
    if (pendingRestoreScrollTop > 0) {
      clearInitialScrollOffset();
      setContentScrollTop(pendingRestoreScrollTop);
      applyHeaderCollapse(pendingRestoreScrollTop);
      scrollCookie.value = encodeMobileScrollCookie(
        route.fullPath,
        pendingRestoreScrollTop
      );
    }
    restoringHeaderScrollTop = 0;
    pendingRestoreScrollTop = 0;
    updateHomeHeaderScroll();
  }
}));
// 父级 header（logo/搜索）与子级 header（返回/标题）切换时跟随页面方向做滑入滑出动画
const mobileHeaderTransitionName = computed(() =>
  mobileRouteDirection.value === 'left-to-right'
    ? 'mobile-header-pop'
    : 'mobile-header-push'
);

const themeVars = computed(() => ({
  primaryColor: primaryColor.value,
  rateIconFullColor: primaryColor.value,
  sliderActiveBackground: primaryColor.value,
  buttonPrimaryBackground: primaryColor.value,
  buttonPrimaryBorderColor: primaryColor.value,
  tabbarItemActiveColor: primaryColor.value,
}));

/**
 * js 文件下使用这个做类型提示
 * @type import('naive-ui').GlobalThemeOverrides
 */
const themeOverrides = computed(() => {
  const primary = primaryColor.value;
  if (isDark.value) {
    return {
      common: {
        primaryColor: primary,
        primaryColorHover: mixHexColor(primary, '#ffffff', 0.2),
        primaryColorPressed: mixHexColor(primary, '#000000', 0.12),
        primaryColorSuppl: mixHexColor(primary, '#ffffff', 0.2),
        bodyColor: '#1e1f22',
        cardColor: '#2b2b2b',
        modalColor: '#3c3f41',
        popoverColor: '#3c3f41',
        tableColor: '#2b2b2b',
        inputColor: '#1e1f22',
        actionColor: '#313335',
        hoverColor: 'rgba(255, 255, 255, 0.06)',
        borderColor: '#45494a',
        dividerColor: '#3c3f41',
        textColorBase: '#a9b7c6',
        textColor1: '#dfe1e5',
        textColor2: '#a9b7c6',
        textColor3: '#808080',
        placeholderColor: '#6e7681',
        borderRadius: '5px'
      },
      Button: {
        textColor: primary
      },
      Select: {
        peers: {
          InternalSelection: {
            textColor: primary
          }
        }
      },
      Tag: {
        borderRadius: '5px'
      }
    };
  }
  return {
    common: {
      primaryColor: primary,
      primaryColorHover: mixHexColor(primary, '#ffffff', 0.12),
      primaryColorPressed: mixHexColor(primary, '#000000', 0.1),
      borderRadius: '5px'
    },
    Button: {
      textColor: primary
    },
    Select: {
      peers: {
        InternalSelection: {
          textColor: primary
        }
      }
    },
    Tag: {
      borderRadius: '5px'
    }
  };
});

let initialRestoreTimer: ReturnType<typeof setTimeout> | null = null;
let initialRestoreCancel: (() => void) | null = null;
const stopInitialScrollRestore = () => {
  if (initialRestoreTimer) {
    clearTimeout(initialRestoreTimer);
    initialRestoreTimer = null;
  }
  initialRestoreCancel?.();
  initialRestoreCancel = null;
};
const startInitialScrollRestore = (target: number) => {
  stopInitialScrollRestore();
  if (target <= 0 || !import.meta.client) {
    return;
  }
  let finished = false;
  const cleanup = () => {
    if (initialRestoreTimer) {
      clearTimeout(initialRestoreTimer);
      initialRestoreTimer = null;
    }
    initialRestoreCancel?.();
    initialRestoreCancel = null;
  };
  const finish = () => {
    if (finished) return;
    finished = true;
    cleanup();
  };
  const deadline = performance.now() + 3000;
  const attempt = () => {
    if (finished) return;
    const scroller = getContentScroller();
    if (scroller) {
      clearInitialScrollOffset();
      scroller.scrollTop = target;
      updateHomeHeaderScroll();
      if (Math.abs(scroller.scrollTop - target) <= 2) {
        finish();
        return;
      }
    }
    if (performance.now() >= deadline) {
      finish();
      return;
    }
    initialRestoreTimer = setTimeout(attempt, 50);
  };
  const cancelOnUser = () => finish();
  window.addEventListener('touchstart', cancelOnUser, { passive: true });
  window.addEventListener('wheel', cancelOnUser, { passive: true });
  initialRestoreCancel = () => {
    window.removeEventListener('touchstart', cancelOnUser);
    window.removeEventListener('wheel', cancelOnUser);
  };
  attempt();
};

watch(() => route.path, async () => {
  stopInitialScrollRestore();
  const restoreTarget = restoreScrollTop.value;
  if (restoreTarget > 0) {
    restoringHeaderScrollTop = restoreTarget;
    applyHeaderCollapse(restoreTarget);
  } else {
    restoringHeaderScrollTop = 0;
    applyHeaderCollapse(0);
  }
  // 等待 DOM 更新后重置滚动；返回时新页面通过 inline top 保持视觉位置，过渡结束后再恢复 scrollTop
  await nextTick();
  setContentScrollTop(0);
  if (restoreTarget > 0) {
    applyHeaderCollapse(restoreTarget);
  } else {
    updateHomeHeaderScroll();
  }
  scheduleScrollbarMetrics();
});

watch([currentHeaderHeight, showHomeCarouselHeader, isMobileUserCenter, footerHeight], () => {
  scheduleScrollbarMetrics();
  applyHeaderCollapse(getContentScroller()?.scrollTop ?? 0);
});

const handleWindowResize = () => {
  scheduleScrollbarMetrics();
};

onMounted(async () => {
  // Telegram 小程序等客户端可能在 hydration 后才切换成移动端，这里补充拉取移动端轮播状态
  if (isHome.value && !isTextNoticeHome.value && !hasMobileHomeCarousel.value) {
    try {
      const items = await fetchMobileHomeCarousels();
      hasMobileHomeCarousel.value = hasDisplayableMobileCarousel(items);
    } catch {
      /* 无轮播时保持普通 header */
    }
  }
  // 浏览器刷新后恢复上次停留在当前页面的滚动位置
  await nextTick();
  if (import.meta.client) {
    onNuxtReady(() => scheduleScrollbarMetrics());
  }
  bindBackTopScroller();
  window.addEventListener('resize', handleWindowResize, { passive: true });
  const target = restoreScrollTop.value;
  if (target > 0) {
    startInitialScrollRestore(target);
  } else {
    clearInitialScrollOffset();
    applyHeaderCollapse(0);
  }
});

onBeforeUnmount(() => {
  stopInitialScrollRestore();
  stopScrollbarDrag?.();
  backTopScroller?.removeEventListener('scroll', updateBackTopVisibility);
  backTopScroller = null;
  scrollbarResizeObserver?.disconnect();
  scrollbarResizeObserver = null;
  scrollbarMutationObserver?.disconnect();
  scrollbarMutationObserver = null;
  if (scrollbarRaf !== null) {
    cancelAnimationFrame(scrollbarRaf);
    scrollbarRaf = null;
  }
  window.removeEventListener('resize', handleWindowResize);
});

const handleClick = () => {
  Crisp.chat.open()
}
</script>

<template>
  <div class="mobile-shell" :style="initialShellStyle">
    <n-config-provider :theme-overrides="themeOverrides" :theme="naiveTheme" :locale="zhCN" :date-locale="dateZhCN">
      <n-dialog-provider>
        <n-message-provider>
          <van-config-provider :theme="isDark ? 'dark' : 'light'" :theme-vars="themeVars">
            <a-extract-style>
              <a-config-provider
                  :locale="antZhCN"
                  :theme="themeConfig"
              >
                <NuxtLoadingIndicator />
                <n-layout position="absolute">
                  <n-layout-header
                      class="mobile-header"
                      :class="{
                        'is-home-carousel': showHomeCarouselHeader,
                        'is-user-overlay': isMobileUserCenter
                      }"
                  >
                    <div
                        ref="headerStageRef"
                        class="mobile-header-stage"
                        :class="{
                          'is-home-carousel': showHomeCarouselHeader,
                          'is-user-center': isMobileUserCenter
                        }"
                        :style="headerStageStyle"
                    >
                      <Transition :name="mobileHeaderTransitionName">
                        <mobile-common-page-shell
                            v-if="mobilePageTitle"
                            key="mobile-page-shell"
                            :title="mobilePageTitle"
                            :fallback="mobilePageBack"
                        />
                        <mobile-common-header v-else key="mobile-common-header"/>
                      </Transition>
                    </div>
                  </n-layout-header>
                  <n-layout
                      ref="contentRef"
                      class="mobile-content-layout"
                      position="absolute"
                      :style="{
                        top: '0px',
                        bottom: '0px',
                        '--mobile-header-height': currentHeaderHeight + 'px',
                        '--mobile-content-padding-top': contentPaddingTop + 'px',
                        '--mobile-footer-height': footerHeight + 'px',
                        backgroundColor: 'var(--bomaos-back)'
                      }"
                      :native-scrollbar="true"
                  >
                    <nuxt-page :transition="mobilePageTransition" />
                    <a
                        v-if="hasCrispFloat"
                        @click="handleClick"
                        style="right:15px;bottom:85px;"
                        class="ant-float-btn ant-float-btn-primary ant-float-btn-circle css-dev-only-do-not-override-u4kgz5"
                        type="button"
                        aria-label="在线客服"
                    >
                      <span class="ant-badge css-dev-only-do-not-override-u4kgz5">
                        <div class="ant-float-btn-body">
                          <div class="ant-float-btn-content">
                            <div class="ant-float-btn-icon">
                              <span role="img" aria-label="customer-service" class="anticon anticon-customer-service">
                                <svg xmlns="http://www.w3.org/2000/svg" width="1em" height="1em" viewBox="0 0 24 24"><path fill="currentColor" d="m13.629 20.472l-.542.916c-.483.816-1.69.816-2.174 0l-.542-.916c-.42-.71-.63-1.066-.968-1.262c-.338-.197-.763-.204-1.613-.219c-1.256-.021-2.043-.098-2.703-.372a5 5 0 0 1-2.706-2.706C2 14.995 2 13.83 2 11.5v-1c0-3.273 0-4.91.737-6.112a5 5 0 0 1 1.65-1.651C5.59 2 7.228 2 10.5 2h3c3.273 0 4.91 0 6.113.737a5 5 0 0 1 1.65 1.65C22 5.59 22 7.228 22 10.5v1c0 2.33 0 3.495-.38 4.413a5 5 0 0 1-2.707 2.706c-.66.274-1.447.35-2.703.372c-.85.015-1.275.022-1.613.219c-.338.196-.548.551-.968 1.262"></path></svg>
                              </span>
                            </div>
                          </div>
                        </div>
                      </span>
                    </a>
                    <button
                        type="button"
                        class="theme-float-btn"
                        :title="isDark ? '切换浅色模式' : '切换深色模式'"
                        :aria-label="isDark ? '切换浅色模式' : '切换深色模式'"
                        :style="{ bottom: themeFloatBottom + 'px' }"
                        @click="toggleTheme"
                    >
                      <svg v-if="isDark" xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24"><circle cx="12" cy="12" r="5" fill="currentColor"/><path fill="currentColor" d="M12 1a1 1 0 0 1 1 1v2a1 1 0 1 1-2 0V2a1 1 0 0 1 1-1m0 17a1 1 0 0 1 1 1v2a1 1 0 1 1-2 0v-2a1 1 0 0 1 1-1M4.22 4.22a1 1 0 0 1 1.42 0l1.41 1.41a1 1 0 0 1-1.41 1.42L4.22 5.64a1 1 0 0 1 0-1.42m12.73 12.73a1 1 0 0 1 1.41 0l1.42 1.41a1 1 0 0 1-1.42 1.42l-1.41-1.42a1 1 0 0 1 0-1.41M1 12a1 1 0 0 1 1-1h2a1 1 0 1 1 0 2H2a1 1 0 0 1-1-1m17 0a1 1 0 0 1 1-1h2a1 1 0 1 1 0 2h-2a1 1 0 0 1-1-1M4.22 19.78a1 1 0 0 1 0-1.42l1.41-1.41a1 1 0 0 1 1.42 1.41l-1.42 1.42a1 1 0 0 1-1.41 0m12.73-12.73a1 1 0 0 1 0-1.41l1.41-1.42a1 1 0 0 1 1.42 1.42l-1.42 1.41a1 1 0 0 1-1.41 0"/></svg>
                      <svg v-else xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>
                    </button>
                    <button
                        type="button"
                        class="theme-float-btn back-top-btn"
                        :class="{ 'is-visible': showBackTop }"
                        title="回到顶部"
                        aria-label="回到顶部"
                        :aria-hidden="!showBackTop"
                        :tabindex="showBackTop ? 0 : -1"
                        @click="scrollToTop"
                    >
                      <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 5.5a1 1 0 0 1 .707.293l6 6a1 1 0 0 1-1.414 1.414L13 8.914V18a1 1 0 1 1-2 0V8.914l-4.293 4.293a1 1 0 0 1-1.414-1.414l6-6A1 1 0 0 1 12 5.5z"/></svg>
                    </button>
                  </n-layout>
                  <n-layout-footer
                      position="absolute"
                      class="mobile-tabbar-footer"
                      :class="{ 'is-hidden': hideMobileTabbar }"
                      :aria-hidden="hideMobileTabbar"
                      :style="{ height: footerHeight + 'px' }"
                  >
                    <mobile-common-tabbar/>
                  </n-layout-footer>
                </n-layout>
                <div
                    v-if="scrollbarThumbHeight > 0"
                    class="mobile-scrollbar"
                    :class="{ 'is-dragging': scrollbarDragging }"
                    :style="{ bottom: footerHeight + 'px' }"
                    aria-hidden="true"
                >
                  <div
                      class="mobile-scrollbar__thumb"
                      :style="{
                        height: scrollbarThumbHeight + 'px',
                        transform: `translateY(${scrollbarThumbTop}px)`
                      }"
                      @pointerdown="onScrollbarPointerDown"
                  />
                </div>
              </a-config-provider>
            </a-extract-style>
            <mobile-common-recharge-prompt />
          </van-config-provider>
        </n-message-provider>
      </n-dialog-provider>
    </n-config-provider>
  </div>
</template>

<style scoped lang="less">
.mobile-shell {
  --mobile-header-height: 56px;
  --mobile-tabbar-height: 70px;
  --mobile-tabbar-transition: 0.34s cubic-bezier(0.22, 1, 0.36, 1);
}

.mobile-header {
  position: relative;
  z-index: 100;
  background: linear-gradient(
    180deg,
    color-mix(in srgb, var(--bomaos-background-color) 84%, transparent) 0%,
    color-mix(in srgb, var(--bomaos-background-color) 66%, transparent) 100%
  );
  -webkit-backdrop-filter: blur(18px) saturate(160%);
  backdrop-filter: blur(18px) saturate(160%);
  border-bottom: 1px solid color-mix(in srgb, var(--bomaos-text-color) 9%, transparent);
  /* 覆盖 Naive LayoutHeader 自带背景过渡，避免路由切换时先闪出旧背景再变透明 */
  transition: none;
}

.mobile-header.is-home-carousel {
  background: transparent;
  -webkit-backdrop-filter: none;
  backdrop-filter: none;
  border-bottom: 0;
}

.mobile-header.is-user-overlay {
  background: transparent;
  -webkit-backdrop-filter: none;
  backdrop-filter: none;
  border-bottom: 0;
}

.mobile-header-stage {
  position: relative;
  box-sizing: border-box;
  height: 55px;
  overflow: hidden;

  &.is-home-carousel {
    --mobile-home-header-height: 200px;
    height: calc(var(--mobile-home-header-height, 200px) - var(--mobile-header-collapse, 0px));
    border-radius:
      0
      0
      calc((1 - var(--mobile-header-progress, 0)) * 10px)
      calc((1 - var(--mobile-header-progress, 0)) * 15px);
  }

  &.is-user-center {
    --mobile-user-header-height: 262px;
    height: calc(
      var(--mobile-user-header-height, 262px) - var(--mobile-header-collapse, 0px)
    );
  }
}

.mobile-header-stage :deep(.mobile-header-push-enter-active),
.mobile-header-stage :deep(.mobile-header-push-leave-active),
.mobile-header-stage :deep(.mobile-header-pop-enter-active),
.mobile-header-stage :deep(.mobile-header-pop-leave-active) {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  transition:
    opacity 0.24s ease,
    transform 0.32s cubic-bezier(0.32, 0.72, 0, 1);
  will-change: transform, opacity;
}

.mobile-header-stage :deep(.mobile-header-push-enter-active),
.mobile-header-stage :deep(.mobile-header-pop-leave-active) {
  z-index: 2;
}

.mobile-header-stage :deep(.mobile-header-push-leave-active),
.mobile-header-stage :deep(.mobile-header-pop-enter-active) {
  z-index: 1;
}

.mobile-header-stage :deep(.mobile-header-push-enter-from) {
  opacity: 0;
  transform: translateX(28px);
}

.mobile-header-stage :deep(.mobile-header-push-leave-to) {
  opacity: 0;
  transform: translateX(-28px);
}

.mobile-header-stage :deep(.mobile-header-pop-enter-from) {
  opacity: 0;
  transform: translateX(-28px);
}

.mobile-header-stage :deep(.mobile-header-pop-leave-to) {
  opacity: 0;
  transform: translateX(28px);
}

.mobile-content-layout {
  transition: bottom var(--mobile-tabbar-transition);
  overflow-x: hidden;

  :deep(.n-layout-scroll-container > .mobile-page-body) {
    margin-top: calc(-1 * var(--mobile-initial-scroll, 0px));
  }

  :deep(.n-layout-scroll-container) {
    position: relative;
    box-sizing: border-box;
    padding-top: var(
      --mobile-content-padding-top,
      var(--mobile-header-height)
    );
    padding-bottom: var(--mobile-footer-height, 71px);
    overflow-x: hidden;
    scrollbar-width: none;
    transition:
      padding-top var(--mobile-tabbar-transition),
      padding-bottom var(--mobile-tabbar-transition);
    -ms-overflow-style: none;

    &::-webkit-scrollbar {
      display: none;
      width: 0;
      height: 0;
    }
  }
}

.mobile-tabbar-footer {
  z-index: 70;
  display: flex;
  flex-direction: column;
  box-sizing: border-box;
  overflow: hidden;
  border-top: 1px solid color-mix(in srgb, var(--bomaos-text-color) 9%, transparent);
  background: linear-gradient(
    180deg,
    color-mix(in srgb, var(--bomaos-background-color) 82%, transparent) 0%,
    color-mix(in srgb, var(--bomaos-background-color) 70%, transparent) 100%
  );
  -webkit-backdrop-filter: blur(18px) saturate(160%);
  backdrop-filter: blur(18px) saturate(160%);
  transform: translate3d(0, 0, 0);
  transition: transform 0.34s cubic-bezier(0.32, 0.72, 0, 1);
  will-change: transform;

  &.is-hidden {
    pointer-events: none;
    transform: translate3d(0, 100%, 0);
  }
}

.mobile-scrollbar {
  position: fixed;
  top: var(--mobile-scrollbar-top, 56px);
  right: 2px;
  z-index: 90;
  width: 4px;
  overflow: hidden;
  pointer-events: none;
  transition: bottom var(--mobile-tabbar-transition);
}

.mobile-scrollbar__thumb {
  width: 100%;
  border-radius: 999px;
  background-color: color-mix(in srgb, var(--bomaos-text-color) 26%, transparent);
  pointer-events: auto;
  touch-action: none;
  transition: background-color 0.18s ease;

  .mobile-scrollbar.is-dragging & {
    background-color: color-mix(in srgb, var(--bomaos-text-color) 44%, transparent);
  }
}

@media (prefers-reduced-motion: reduce) {
  .mobile-content-layout,
  .mobile-header-stage,
  .mobile-tabbar-footer {
    transition: none;
  }

  .mobile-header-stage :deep(.mobile-header-push-enter-active),
  .mobile-header-stage :deep(.mobile-header-push-leave-active),
  .mobile-header-stage :deep(.mobile-header-pop-enter-active),
  .mobile-header-stage :deep(.mobile-header-pop-leave-active) {
    transition: none;
  }
}

.theme-float-btn {
  position: fixed;
  right: 15px;
  bottom: 85px;
  z-index: 99;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background-color: var(--bomaos-color-primary);
  color: #fff;
  cursor: pointer;
  box-shadow: 0 6px 16px rgba(0, 0, 0, 0.16);
  transition: transform 0.2s ease;

  &:active {
    transform: scale(0.95);
  }
}

.back-top-btn {
  bottom: 133px;
  opacity: 0;
  visibility: hidden;
  pointer-events: none;
  transform: translateY(8px) scale(0.9);
  transition:
    opacity 0.22s ease,
    transform 0.22s ease,
    visibility 0.22s ease;

  &.is-visible {
    opacity: 1;
    visibility: visible;
    pointer-events: auto;
    transform: translateY(0) scale(1);
  }

  &:active {
    transform: translateY(0) scale(0.95);
  }
}

.ant-float-btn {
  box-sizing: border-box;
  margin: 0;
  padding: 0;
  color: rgba(0, 0, 0, 0.88);
  font-size: 14px;
  line-height: 1.5714285714285714;
  list-style: none;
  font-family: -apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Helvetica Neue',Arial,'Noto Sans',sans-serif,'Apple Color Emoji','Segoe UI Emoji','Segoe UI Symbol','Noto Color Emoji';
  border: none;
  position: fixed;
  cursor: pointer;
  z-index: 99;
  display: block;
  justify-content: center;
  align-items: center;
  width: 40px;
  height: 40px;
  inset-inline-end: 24px;
  inset-block-end: 48px;
  box-shadow: 0 6px 16px 0 rgba(0, 0, 0, 0.08), 0 3px 6px -4px rgba(0, 0, 0, 0.12), 0 9px 28px 8px rgba(0, 0, 0, 0.05);

  .ant-float-btn-body {
    .ant-float-btn-content {
      overflow: hidden;
      text-align: center;
      min-height: 35px;
      display: flex;
      flex-direction: column;
      justify-content: center;
      align-items: center;
      padding: 2px 4px;

      .ant-float-btn-icon {
        color: var(--bomaos-white);
      }

      .ant-float-btn-icon {
        text-align: center;
        margin: auto;
        width: 18px;
        font-size: 18px;
        line-height: 1;
      }
    }
  }
}

.ant-float-btn-primary {
  background-color: var(--bomaos-color-primary);

  .ant-float-btn-body {
    background-color: var(--bomaos-color-primary);
    transition: background-color 0.2s;
  }
}

.ant-float-btn-circle {
  height: 40px;
  border-radius: 50%;

  .ant-float-btn-body {
    border-radius: 50%;
  }
}

.ant-float-btn .ant-badge {
  width: 100%;
  height: 100%;
}

.ant-badge {
  box-sizing: border-box;
  margin: 0;
  padding: 0;
  color: rgba(0, 0, 0, 0.88);
  font-size: 14px;
  line-height: 1;
  list-style: none;
  font-family: -apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Helvetica Neue',Arial,'Noto Sans',sans-serif,'Apple Color Emoji','Segoe UI Emoji','Segoe UI Symbol','Noto Color Emoji';
  position: relative;
  display: inline-block;
  width: fit-content;
}
</style>
