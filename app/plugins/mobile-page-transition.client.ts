/**
 * 记录移动端页面转场方向，供 iOS 风格 push/pop 转场选择动画：
 * - right-to-left（从右往左）：新页面从右侧滑入，旧页面向左视差退后
 * - left-to-right（从左往右）：当前页面向右滑出，新页面从左侧视差进入
 *
 * 底部 tabbar 之间切换时，按 tab 排列顺序决定方向：
 * 切到更靠右的 tab 用从右往左，切到更靠左的 tab 用从左往右。
 */
type MobileRouteMotion = 'left-to-right' | 'right-to-left';

import {
  flushMobileScrollPositions,
  getMobileScrollPositions,
  normalizeMobileScrollTop
} from '~/utils/mobile-scroll';
import {
  clearMobileInitialScrollOffset,
  encodeMobileScrollCookie,
  MOBILE_INITIAL_SCROLL_STATE_KEY,
  MOBILE_SCROLL_COOKIE
} from '~/utils/mobile-scroll-cookie';

const TAB_ROUTES = ['/', '/blog', '/user/orders', '/user'];

function getTabIndex(path: string): number {
  if (!path) return -1;
  const normalized = path.length > 1 ? path.replace(/\/+$/, '') : path;
  return TAB_ROUTES.indexOf(normalized);
}

export default defineNuxtPlugin(() => {
  if (import.meta.server) return;
  const router = useRouter();
  const direction = useState<MobileRouteMotion>('mobile-route-direction', () => 'right-to-left');
  const leaveScrollTop = useState<number>('mobile-route-leave-scroll-top', () => 0);
  const scrollCookie = useCookie<string | null>(MOBILE_SCROLL_COOKIE, {
    maxAge: 60 * 60 * 24 * 7,
    path: '/',
    sameSite: 'lax'
  });
  // 每个路由上次停留的滚动位置，返回时恢复；同时持久化到 sessionStorage 支持浏览器刷新
  const persistedScrollPositions = getMobileScrollPositions();
  const scrollPositions = useState<Record<string, number>>(
    'mobile-route-scroll-positions',
    () => ({ ...persistedScrollPositions })
  );
  const restoreScrollTop = useState<number>('mobile-route-restore-scroll-top', () => 0);
  const initialScrollOffset = useState<number>(
    MOBILE_INITIAL_SCROLL_STATE_KEY,
    () => 0
  );
  const clearInitialScrollOffset = () => {
    initialScrollOffset.value = 0;
    clearMobileInitialScrollOffset();
  };

  const getMobileScroller = () =>
    document.querySelector<HTMLElement>(
      '.mobile-content-layout .n-layout-scroll-container'
    );

  const locationFullPath = `${window.location.pathname}${window.location.search}${window.location.hash}`;
  const initialFullPath = router.currentRoute.value.fullPath || locationFullPath;
  const initialSavedScroll =
    persistedScrollPositions[initialFullPath] ??
    persistedScrollPositions[locationFullPath];
  if (typeof initialSavedScroll === 'number' && initialSavedScroll > 0) {
    restoreScrollTop.value = initialSavedScroll;
  }

  // 刷新场景下尽早恢复 SSR 已渲染内容的滚动位置，减少先闪到顶部再跳回的情况
  if (typeof initialSavedScroll === 'number' && initialSavedScroll > 0) {
    let earlyCancelled = false;
    let earlyAttempts = 0;
    const stopEarlyRestore = () => {
      earlyCancelled = true;
      window.removeEventListener('touchmove', stopEarlyRestore);
      window.removeEventListener('wheel', stopEarlyRestore);
    };
    window.addEventListener('touchmove', stopEarlyRestore, { passive: true });
    window.addEventListener('wheel', stopEarlyRestore, { passive: true });
    const applyEarlyRestore = () => {
      if (earlyCancelled) return;
      const scroller = getMobileScroller();
      if (scroller) {
        clearInitialScrollOffset();
        scroller.scrollTop = initialSavedScroll;
      }
      if (earlyAttempts++ < 60) {
        requestAnimationFrame(applyEarlyRestore);
      } else {
        stopEarlyRestore();
      }
    };
    requestAnimationFrame(applyEarlyRestore);
  }

  const saveScrollToStorage = (
    fullPath: string,
    top: number,
    updateState = false
  ) => {
    if (!fullPath) return;
    const normalized = normalizeMobileScrollTop(top);
    persistedScrollPositions[fullPath] = normalized;
    scrollCookie.value = encodeMobileScrollCookie(fullPath, normalized);
    flushMobileScrollPositions();
    if (updateState) {
      scrollPositions.value = {
        ...scrollPositions.value,
        [fullPath]: normalized
      };
    }
  };

  // 刷新/关闭前保存当前滚动位置
  let suppressScrollSaveUntil = performance.now();
  let scrollSaveTimer: ReturnType<typeof setTimeout> | null = null;
  let pendingScrollSave: { fullPath: string; top: number } | null = null;
  const latestScrollPositions: Record<string, number> = {};

  const flushPendingScrollSave = () => {
    if (scrollSaveTimer) {
      clearTimeout(scrollSaveTimer);
      scrollSaveTimer = null;
    }
    if (!pendingScrollSave) return;
    const { fullPath, top } = pendingScrollSave;
    pendingScrollSave = null;
    saveScrollToStorage(fullPath, top);
  };

  const handleMobileScroll = (event: Event) => {
    if (performance.now() < suppressScrollSaveUntil) return;
    const target = event.target as HTMLElement | null;
    if (!target?.classList?.contains('n-layout-scroll-container')) return;
    if (!target.closest('.mobile-content-layout')) return;
    const fullPath = router.currentRoute.value.fullPath;
    if (!fullPath) return;
    const top = normalizeMobileScrollTop(target.scrollTop);
    latestScrollPositions[fullPath] = top;
    pendingScrollSave = { fullPath, top };
    if (!scrollSaveTimer) {
      scrollSaveTimer = setTimeout(flushPendingScrollSave, 120);
    }
  };

  const saveCurrentScrollImmediately = () => {
    const scroller = getMobileScroller();
    const fullPath = router.currentRoute.value.fullPath;
    if (!scroller || !fullPath) return;
    const currentTop = normalizeMobileScrollTop(scroller.scrollTop);
    const observedTop = latestScrollPositions[fullPath];
    // 某些移动浏览器在刷新卸载阶段会把内部滚动容器位置重置为 0，
    // 此时保留最后一次真实观察到的滚动位置，避免把已保存的位置覆盖成顶部。
    const top =
      currentTop === 0 && typeof observedTop === 'number' && observedTop > 0
        ? observedTop
        : currentTop;
    pendingScrollSave = { fullPath, top };
    flushPendingScrollSave();
  };

  document.addEventListener('scroll', handleMobileScroll, {
    capture: true,
    passive: true
  });
  window.addEventListener('pagehide', saveCurrentScrollImmediately);
  window.addEventListener('beforeunload', saveCurrentScrollImmediately);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      saveCurrentScrollImmediately();
    }
  });

  let lastPosition: number | null = null;
  const initialState = window.history.state as { position?: number } | null;
  if (typeof initialState?.position === 'number') {
    lastPosition = initialState.position;
  }

  let stack: string[] = [router.currentRoute.value.fullPath];
  let index = 0;

  router.beforeEach((to, from) => {
    // 水合阶段可能触发同路由的初始化导航，跳过以免覆盖已保存的滚动位置
    if (to.fullPath === from.fullPath) {
      return;
    }
    flushPendingScrollSave();
    const scroller = getMobileScroller();
    const fromScrollTop = scroller?.scrollTop ?? 0;
    leaveScrollTop.value = fromScrollTop;
    if (from.fullPath) {
      latestScrollPositions[from.fullPath] = normalizeMobileScrollTop(fromScrollTop);
    }
    if (from.fullPath) {
      saveScrollToStorage(from.fullPath, fromScrollTop, true);
    }
    suppressScrollSaveUntil = performance.now() + 700;

    const state = window.history.state as { position?: number } | null;
    const position = typeof state?.position === 'number' ? state.position : null;
    let isHistoryBack = false;

    if (position !== null && lastPosition !== null) {
      isHistoryBack = position < lastPosition;
    } else if (stack[index - 1] === to.fullPath) {
      isHistoryBack = true;
    }
    if (!isHistoryBack) {
      // 前进到新页面默认从顶部开始，重置该地址旧的滚动记录
      saveScrollToStorage(to.fullPath, 0, true);
    }

    if (isHistoryBack) {
      if (stack[index - 1] === to.fullPath) {
        index -= 1;
      } else {
        const prevIndex = stack.lastIndexOf(to.fullPath, index - 1);
        if (prevIndex >= 0) index = prevIndex;
      }
    } else if (stack[index + 1] === to.fullPath) {
      index += 1;
    } else {
      stack = stack.slice(0, index + 1);
      stack.push(to.fullPath);
      index = stack.length - 1;
    }

    let motion: MobileRouteMotion = isHistoryBack ? 'left-to-right' : 'right-to-left';

    // 底部 tabbar 之间切换时，按 tab 顺序决定滑动方向
    const fromTabIndex = getTabIndex(from.path);
    const toTabIndex = getTabIndex(to.path);
    if (fromTabIndex >= 0 && toTabIndex >= 0 && fromTabIndex !== toTabIndex) {
      motion = toTabIndex > fromTabIndex ? 'right-to-left' : 'left-to-right';
    }

    direction.value = motion;

    const savedTargetScroll = isHistoryBack
      ? scrollPositions.value[to.fullPath] ?? persistedScrollPositions[to.fullPath]
      : 0;
    restoreScrollTop.value =
      typeof savedTargetScroll === 'number' && savedTargetScroll > 0
        ? savedTargetScroll
        : 0;
  });

  router.afterEach((_to, _from, failure) => {
    if (failure) return;
    const state = window.history.state as { position?: number } | null;
    if (typeof state?.position === 'number') {
      lastPosition = state.position;
    }
  });
});
