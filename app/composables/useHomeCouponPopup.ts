import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { claimCoupon, type CouponTemplate } from '~/api/coupon';

const POPUP_SHOWN_STORAGE_KEY = 'bomaos_home_coupon_popup_shown_v1';

export interface UseHomeCouponPopupOptions {
  popupCoupons: { readonly value: CouponTemplate[] | undefined };
  refreshPopupCoupons: () => Promise<CouponTemplate[] | undefined>;
  token: { readonly value: string | null | undefined };
  routeFullPath: string;
  isInitialHydration: boolean;
}

/** 首页优惠券弹窗逻辑：弹出规则、领取状态与本地间隔记录 */
export function useHomeCouponPopup(options: UseHomeCouponPopupOptions) {
  const visible = ref(false);
  const coupons = ref<CouponTemplate[]>([]);
  const claimingId = ref<number | null>(null);
  const batchClaiming = ref(false);

  const remainingCount = computed(
    () => coupons.value.filter((item) => item.canClaim).length
  );

  let showTimer: ReturnType<typeof setTimeout> | null = null;
  let retryTimer: ReturnType<typeof setTimeout> | null = null;
  let closeTimer: ReturnType<typeof setTimeout> | null = null;

  const clearTimers = () => {
    if (showTimer) {
      clearTimeout(showTimer);
      showTimer = null;
    }
    if (retryTimer) {
      clearTimeout(retryTimer);
      retryTimer = null;
    }
    if (closeTimer) {
      clearTimeout(closeTimer);
      closeTimer = null;
    }
  };

  /* 弹窗展示频率：按每张券后台配置的间隔小时记录在本机 */
  const readShownMap = (): Record<string, number> => {
    if (!import.meta.client) {
      return {};
    }
    try {
      const raw = window.localStorage.getItem(POPUP_SHOWN_STORAGE_KEY);
      if (!raw) {
        return {};
      }
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
      return {};
    }
  };

  const writeShownMap = (map: Record<string, number>) => {
    if (!import.meta.client) {
      return;
    }
    try {
      window.localStorage.setItem(POPUP_SHOWN_STORAGE_KEY, JSON.stringify(map));
    } catch {
      /* 浏览器禁用 localStorage 时忽略 */
    }
  };

  const markShown = (list: CouponTemplate[]) => {
    const map = readShownMap();
    const now = Date.now();
    list.forEach((coupon) => {
      map[String(coupon.couponId)] = now;
    });
    writeShownMap(map);
  };

  const forgetShown = (couponIds: number[]) => {
    if (!couponIds.length) {
      return;
    }
    const map = readShownMap();
    couponIds.forEach((id) => {
      delete map[String(id)];
    });
    writeShownMap(map);
  };

  const filterEligibleCoupons = (list: CouponTemplate[]): CouponTemplate[] => {
    const shownMap = readShownMap();
    const now = Date.now();
    return (list || []).filter((coupon) => {
      if (Number(coupon.popupEnabled ?? 0) !== 1) {
        return false;
      }
      /* 已领完/达到每人限领的券不再参与弹窗；全部领完时整个弹窗都不弹 */
      if (coupon.canClaim === false) {
        return false;
      }
      const intervalHours = Number(coupon.popupIntervalHours ?? 0);
      if (intervalHours > 0) {
        const lastShown = Number(shownMap[String(coupon.couponId)] ?? 0);
        if (lastShown > 0 && now - lastShown < intervalHours * 3600 * 1000) {
          return false;
        }
      }
      return true;
    });
  };

  /* 首页已有其他弹窗（如购前须知）打开时，延后展示优惠券弹窗 */
  const hasOpenOverlay = () => {
    if (!import.meta.client) {
      return false;
    }
    const overlays = Array.from(
      document.querySelectorAll<HTMLElement>(
        '.van-overlay, .n-modal-mask, .ant-modal-mask, .ant-modal-wrap'
      )
    );
    return overlays.some((el) => {
      const style = window.getComputedStyle(el);
      return (
        style.display !== 'none' &&
        style.visibility !== 'hidden' &&
        Number(style.opacity || '1') > 0
      );
    });
  };

  const attemptShow = () => {
    if (visible.value || !coupons.value.length) {
      return;
    }
    if (hasOpenOverlay()) {
      retryTimer = setTimeout(attemptShow, 1000);
      return;
    }
    visible.value = true;
    markShown(coupons.value);
  };

  const markCouponClaimed = (couponId: number) => {
    const target = coupons.value.find(
      (item) => Number(item.couponId) === Number(couponId)
    );
    if (!target) {
      return;
    }
    const limit = Math.max(1, Number(target.perUserLimit ?? 1) || 1);
    target.claimedCount = Number(target.claimedCount ?? 0) + 1;
    if (Number(target.totalQuantity ?? 0) > 0) {
      target.remainingQuantity = Math.max(
        0,
        Number(target.remainingQuantity ?? 0) - 1
      );
    }
    if (
      target.claimedCount >= limit ||
      (Number(target.totalQuantity ?? 0) > 0 &&
        Number(target.remainingQuantity ?? 0) <= 0)
    ) {
      target.canClaim = false;
    }
  };

  const scheduleAutoClose = () => {
    if (remainingCount.value > 0) {
      return;
    }
    if (closeTimer) {
      clearTimeout(closeTimer);
    }
    closeTimer = setTimeout(() => {
      visible.value = false;
    }, 900);
  };

  const redirectToLogin = async () => {
    forgetShown(coupons.value.map((item) => Number(item.couponId)));
    visible.value = false;
    await navigateTo({ path: '/login', query: { from: options.routeFullPath } });
  };

  const onClaim = async (coupon: CouponTemplate) => {
    if (!coupon.canClaim || claimingId.value !== null || batchClaiming.value) {
      return;
    }
    if (!options.token.value) {
      await redirectToLogin();
      return;
    }
    claimingId.value = coupon.couponId;
    try {
      await claimCoupon(coupon.couponId);
      markCouponClaimed(coupon.couponId);
      showNotify({ type: 'success', message: '领取成功，已放入我的优惠券' });
      scheduleAutoClose();
    } catch (error: any) {
      const message = error?.message || '领取失败';
      showNotify({ type: 'warning', message });
      if (/已领取/.test(message)) {
        coupon.canClaim = false;
        scheduleAutoClose();
      }
    } finally {
      claimingId.value = null;
    }
  };

  const onClaimAll = async () => {
    if (batchClaiming.value || claimingId.value !== null) {
      return;
    }
    const pending = coupons.value.filter((item) => item.canClaim);
    if (!pending.length) {
      return;
    }
    if (!options.token.value) {
      await redirectToLogin();
      return;
    }
    batchClaiming.value = true;
    let successCount = 0;
    let lastError = '';
    for (const coupon of pending) {
      try {
        await claimCoupon(coupon.couponId);
        markCouponClaimed(coupon.couponId);
        successCount += 1;
      } catch (error: any) {
        lastError = error?.message || '领取失败';
        if (/已领取/.test(lastError)) {
          coupon.canClaim = false;
        }
      }
    }
    batchClaiming.value = false;
    if (successCount > 0) {
      showNotify({
        type: 'success',
        message: `成功领取 ${successCount} 张优惠券`
      });
    } else if (lastError) {
      showNotify({ type: 'warning', message: lastError });
    }
    scheduleAutoClose();
  };

  const close = () => {
    visible.value = false;
  };

  onMounted(async () => {
    if (!import.meta.client) {
      return;
    }
    let list = options.popupCoupons.value ?? [];
    /* 首次 SSR 水合直接使用服务端数据；站内再次进入首页则刷新最新券状态 */
    if (!options.isInitialHydration) {
      try {
        const refreshed = await options.refreshPopupCoupons();
        list = refreshed ?? list;
      } catch {
        /* 使用已有数据 */
      }
    }
    const eligible = filterEligibleCoupons(list);
    if (!eligible.length) {
      return;
    }
    coupons.value = eligible.map((item) => ({ ...item }));
    const minDelaySeconds = Math.min(
      ...eligible.map((item) => Math.max(0, Number(item.popupDelay ?? 1)))
    );
    showTimer = setTimeout(attemptShow, minDelaySeconds * 1000);
  });

  onBeforeUnmount(() => {
    clearTimers();
  });

  return {
    visible,
    coupons,
    claimingId,
    batchClaiming,
    remainingCount,
    onClaim,
    onClaimAll,
    close
  };
}
