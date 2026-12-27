import { reactive, ref } from 'vue';
import {
  claimCoupon,
  getClaimableCoupons,
  pageMyCoupons,
  type CouponTemplate,
  type MemberCouponItem
} from '~/api/coupon';

export interface MyCouponListState {
  list: MemberCouponItem[];
  page: number;
  count: number;
  loading: boolean;
  loaded: boolean;
  finished: boolean;
}

const PAGE_SIZE = 10;

const createMyCouponState = (): MyCouponListState => ({
  list: [],
  page: 0,
  count: 0,
  loading: false,
  loaded: false,
  finished: false
});

/** 领券中心：可领取优惠券列表与领取状态 */
export function useCouponClaimable() {
  const claimableCoupons = ref<CouponTemplate[]>([]);
  const claimableLoading = ref(false);
  const claimableLoaded = ref(false);
  const claimableError = ref('');
  const claimingId = ref<number | null>(null);

  const loadClaimable = async (force = false) => {
    if (claimableLoading.value) {
      return;
    }
    if (claimableLoaded.value && !force) {
      return;
    }
    claimableLoading.value = true;
    claimableError.value = '';
    try {
      claimableCoupons.value = await getClaimableCoupons();
      claimableLoaded.value = true;
    } catch (error: any) {
      claimableError.value = error?.message || '获取优惠券失败';
      claimableLoaded.value = true;
      throw error;
    } finally {
      claimableLoading.value = false;
    }
  };

  /** 使用服务端预取数据初始化，避免首屏二次请求 */
  const hydrateClaimable = (list: CouponTemplate[] | null | undefined) => {
    if (!Array.isArray(list)) {
      return;
    }
    claimableCoupons.value = list.map((item) => ({ ...item }));
    claimableLoaded.value = true;
    claimableError.value = '';
    claimableLoading.value = false;
  };

  const claim = async (couponId: number) => {
    if (claimingId.value !== null) {
      return null;
    }
    claimingId.value = couponId;
    try {
      const result = await claimCoupon(couponId);
      const target = claimableCoupons.value.find(
        (item) => Number(item.couponId) === Number(couponId)
      );
      if (target) {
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
      }
      return result ?? { memberCouponId: 0 };
    } catch (error) {
      loadClaimable(true).catch(() => undefined);
      throw error;
    } finally {
      claimingId.value = null;
    }
  };

  return {
    claimableCoupons,
    claimableLoading,
    claimableLoaded,
    claimableError,
    claimingId,
    loadClaimable,
    hydrateClaimable,
    claim
  };
}

/** 我的优惠券：按状态（0 可使用 / 1 已使用 / 2 已过期）分页加载 */
export function useMyCoupons() {
  const tabs = [
    { status: 0, label: '可使用' },
    { status: 1, label: '已使用' },
    { status: 2, label: '已过期' }
  ] as const;
  const activeStatus = ref(0);
  const states = reactive<MyCouponListState[]>([
    createMyCouponState(),
    createMyCouponState(),
    createMyCouponState()
  ]);

  const loadStatus = async (status: number, reset = false) => {
    const state = states[status];
    if (!state || state.loading) {
      return;
    }
    if (!reset && state.loaded && state.finished) {
      return;
    }
    const targetPage = reset ? 1 : state.page + 1;
    state.loading = true;
    try {
      const res = await pageMyCoupons({
        page: targetPage,
        limit: PAGE_SIZE,
        status
      });
      const list = res.list ?? [];
      if (reset) {
        state.list = list;
        state.page = 1;
      } else {
        state.list = [...state.list, ...list];
        state.page = targetPage;
      }
      state.count = Number(res.count ?? state.list.length);
      state.loaded = true;
      state.finished =
        state.list.length >= state.count || list.length < PAGE_SIZE;
    } finally {
      state.loading = false;
    }
  };

  /** 使用服务端预取数据初始化指定状态列表 */
  const hydrateStatus = (
    status: number,
    res: { list?: MemberCouponItem[]; count?: number } | null | undefined
  ) => {
    const state = states[status];
    if (!state || !res) {
      return;
    }
    const list = res.list ?? [];
    state.list = list.map((item) => ({ ...item }));
    state.page = 1;
    state.count = Number(res.count ?? list.length);
    state.loading = false;
    state.loaded = true;
    state.finished = state.list.length >= state.count || list.length < PAGE_SIZE;
  };

  const switchStatus = async (status: number) => {
    activeStatus.value = status;
    if (!states[status]?.loaded) {
      await loadStatus(status, true);
    }
  };

  const loadMore = async () => {
    await loadStatus(activeStatus.value, false);
  };

  const refreshActive = async () => {
    await loadStatus(activeStatus.value, true);
  };

  const resetStatuses = () => {
    states.forEach((state) => {
      state.list = [];
      state.page = 0;
      state.count = 0;
      state.loaded = false;
      state.finished = false;
    });
  };

  return {
    tabs,
    activeStatus,
    states,
    pageSize: PAGE_SIZE,
    loadStatus,
    hydrateStatus,
    switchStatus,
    loadMore,
    refreshActive,
    resetStatuses
  };
}
