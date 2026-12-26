<script setup lang="ts">
import {
  getClaimableCoupons,
  pageMyCoupons,
  type CouponTemplate,
  type MemberCouponItem
} from '~/api/coupon';
import type { PageResult } from '~/api';
import {
  useCouponClaimable,
  useMyCoupons
} from '~/composables/useCouponCenter';
import { memberCouponStatusText } from '~/utils/coupon';

type CouponTabKey = 'unused' | 'used' | 'expired' | 'claim';

const tabStatusMap: Record<Exclude<CouponTabKey, 'claim'>, number> = {
  unused: 0,
  used: 1,
  expired: 2
};

interface MobileCouponsInitialData {
  unused: PageResult<MemberCouponItem> | null;
  used: PageResult<MemberCouponItem> | null;
  expired: PageResult<MemberCouponItem> | null;
  claimable: CouponTemplate[] | null;
}

const activeTab = ref<CouponTabKey>('unused');
const nuxtApp = useNuxtApp();
const token = useCookie<string | null>('token');
const isInitialHydration = import.meta.client && nuxtApp.isHydrating;
const {
  tabs,
  states,
  pageSize,
  loadStatus,
  hydrateStatus,
  switchStatus,
  loadMore
} = useMyCoupons();
const {
  claimableCoupons,
  claimableLoading,
  claimableLoaded,
  claimableError,
  claimingId,
  loadClaimable,
  hydrateClaimable,
  claim
} = useCouponClaimable();

const fetchInitialCoupons = async (): Promise<MobileCouponsInitialData> => {
  if (!token.value) {
    return { unused: null, used: null, expired: null, claimable: null };
  }
  const [unused, used, expired, claimable] = await Promise.all([
    pageMyCoupons({ page: 1, limit: pageSize, status: 0 }).catch(() => null),
    pageMyCoupons({ page: 1, limit: pageSize, status: 1 }).catch(() => null),
    pageMyCoupons({ page: 1, limit: pageSize, status: 2 }).catch(() => null),
    getClaimableCoupons().catch(() => null)
  ]);
  return { unused, used, expired, claimable };
};

const {
  data: initialCoupons,
  refresh: refreshInitialCoupons
} = await useAsyncData('mobile_user_coupons_initial', fetchInitialCoupons, {
  default: (): MobileCouponsInitialData => ({
    unused: null,
    used: null,
    expired: null,
    claimable: null
  })
});

const hydrateInitialCoupons = (
  payload?: MobileCouponsInitialData | null
) => {
  if (!payload) {
    return;
  }
  hydrateStatus(0, payload.unused);
  hydrateStatus(1, payload.used);
  hydrateStatus(2, payload.expired);
  if (payload.claimable) {
    hydrateClaimable(payload.claimable);
  }
};

hydrateInitialCoupons(initialCoupons.value);

const tabItems = computed(() => [
  ...tabs.map((item) => {
    const key = (
      item.status === 0 ? 'unused' : item.status === 1 ? 'used' : 'expired'
    ) as Exclude<CouponTabKey, 'claim'>;
    return {
      key,
      label: item.label,
      count: states[item.status].loaded ? states[item.status].count : null
    };
  }),
  {
    key: 'claim' as CouponTabKey,
    label: '领券中心',
    count: claimableLoaded.value ? claimableCoupons.value.length : null
  }
]);

const currentState = computed(() =>
  activeTab.value === 'claim' ? null : states[tabStatusMap[activeTab.value]]
);

const panelTitle = computed(() => {
  if (activeTab.value === 'claim') {
    return '领券中心';
  }
  if (activeTab.value === 'unused') {
    return '可使用优惠券';
  }
  if (activeTab.value === 'used') {
    return '已使用优惠券';
  }
  return '已过期优惠券';
});

const panelHint = computed(() => {
  if (activeTab.value === 'claim') {
    return '数量有限，先到先得';
  }
  if (currentState.value?.loaded) {
    return `共 ${currentState.value.count} 张`;
  }
  return '加载中...';
});

const isRefreshing = computed(() =>
  activeTab.value === 'claim'
    ? claimableLoading.value
    : Boolean(currentState.value?.loading)
);

const switchTab = async (key: CouponTabKey) => {
  if (activeTab.value === key) {
    return;
  }
  activeTab.value = key;
  if (key === 'claim') {
    try {
      await loadClaimable();
    } catch (error: any) {
      showNotify({ type: 'warning', message: error?.message || '获取优惠券失败' });
    }
    return;
  }
  try {
    await switchStatus(tabStatusMap[key]);
  } catch (error: any) {
    showNotify({ type: 'warning', message: error?.message || '获取优惠券失败' });
  }
};

const refreshCurrent = async () => {
  if (activeTab.value === 'claim') {
    try {
      await loadClaimable(true);
    } catch (error: any) {
      showNotify({ type: 'warning', message: error?.message || '获取优惠券失败' });
    }
    return;
  }
  try {
    await loadStatus(tabStatusMap[activeTab.value], true);
  } catch (error: any) {
    showNotify({ type: 'warning', message: error?.message || '获取优惠券失败' });
  }
};

const onLoadMore = async () => {
  if (activeTab.value === 'claim') {
    return;
  }
  try {
    await loadMore();
  } catch (error: any) {
    showToast(error?.message || '加载失败');
  }
};

const claimActionText = (coupon: CouponTemplate) => {
  if (coupon.canClaim) {
    return Number(coupon.claimedCount ?? 0) > 0 ? '再领一张' : '立即领取';
  }
  const limit = Math.max(1, Number(coupon.perUserLimit ?? 1) || 1);
  if (Number(coupon.claimedCount ?? 0) >= limit) {
    return '已领取';
  }
  if (
    Number(coupon.totalQuantity ?? 0) > 0 &&
    Number(coupon.remainingQuantity ?? 0) <= 0
  ) {
    return '已领完';
  }
  return '不可领取';
};

const onClaim = async (coupon: CouponTemplate) => {
  if (!coupon.canClaim) {
    return;
  }
  try {
    await claim(coupon.couponId);
    showNotify({ type: 'success', message: '领取成功，已放入我的优惠券' });
    await loadStatus(0, true).catch(() => undefined);
  } catch (error: any) {
    showNotify({ type: 'warning', message: error?.message || '领取失败' });
  }
};

const goUse = () => {
  navigateTo('/');
};

onMounted(async () => {
  const payload = initialCoupons.value;
  const hasInitialData = !!payload && !!(payload.unused || payload.claimable);
  if (hasInitialData) {
    /* SSR 已输出首屏数据；SPA 再次进入页面时刷新保持最新状态 */
    if (!isInitialHydration) {
      try {
        const result = await refreshInitialCoupons();
        hydrateInitialCoupons(result.data.value);
      } catch {
        /* 刷新失败时保留已有数据 */
      }
    }
    if (!states[0].loaded) {
      loadStatus(0, true).catch(() => undefined);
    }
    if (!states[1].loaded) {
      loadStatus(1, true).catch(() => undefined);
    }
    if (!states[2].loaded) {
      loadStatus(2, true).catch(() => undefined);
    }
    if (!claimableLoaded.value) {
      loadClaimable(true).catch(() => undefined);
    }
    return;
  }
  switchStatus(0).catch((error: any) => {
    showNotify({ type: 'warning', message: error?.message || '获取优惠券失败' });
  });
  loadStatus(1, true).catch(() => undefined);
  loadStatus(2, true).catch(() => undefined);
  loadClaimable(true).catch(() => undefined);
});
</script>

<template>
  <div class="mobile-coupons">
    <div class="coupon-hero">
      <div class="coupon-hero__main">
        <span class="coupon-hero__eyebrow">COUPON</span>
        <h2 class="coupon-hero__title">我的优惠券</h2>
        <p class="coupon-hero__desc">下单时自动抵扣金额</p>
      </div>
      <div class="coupon-hero__stats">
        <div class="coupon-hero__stat">
          <strong>{{ states[0].loaded ? states[0].count : '--' }}</strong>
          <span>可使用</span>
        </div>
        <i class="coupon-hero__divider" aria-hidden="true"></i>
        <div class="coupon-hero__stat">
          <strong>{{ claimableLoaded ? claimableCoupons.length : '--' }}</strong>
          <span>可领取</span>
        </div>
      </div>
      <span class="coupon-hero__circle coupon-hero__circle--one" aria-hidden="true"></span>
      <span class="coupon-hero__circle coupon-hero__circle--two" aria-hidden="true"></span>
    </div>

    <div class="coupon-tabs-wrap">
      <div class="coupon-tabs" role="tablist" aria-label="优惠券分类">
        <button
          v-for="item in tabItems"
          :key="item.key"
          type="button"
          role="tab"
          class="coupon-tab"
          :class="{ active: activeTab === item.key }"
          :aria-selected="activeTab === item.key"
          @click="switchTab(item.key)"
        >
          <span>{{ item.label }}</span>
          <em v-if="item.count !== null">{{ item.count }}</em>
        </button>
      </div>
    </div>

    <div class="coupon-panel__head">
      <div class="coupon-panel__head-main">
        <h3>{{ panelTitle }}</h3>
        <p>{{ panelHint }}</p>
      </div>
      <button
        type="button"
        class="coupon-refresh-btn"
        :class="{ 'is-loading': isRefreshing }"
        :disabled="isRefreshing"
        @click="refreshCurrent"
      >
        <svg viewBox="0 0 24 24" width="14" height="14" fill="none" aria-hidden="true">
          <path
            d="M20 11a8 8 0 1 0-2.3 5.7M20 5v6h-6"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
        </svg>
        <span>刷新</span>
      </button>
    </div>

    <div class="coupon-panel__body">
      <template v-if="activeTab === 'claim'">
        <div
          v-if="claimableLoading && !claimableCoupons.length"
          class="coupon-skeleton"
        >
          <van-skeleton
            v-for="n in 2"
            :key="n"
            title
            :row="3"
            class="coupon-skeleton__item"
          />
        </div>
        <div v-else-if="claimableCoupons.length" class="coupon-items">
          <common-coupon-item
            v-for="coupon in claimableCoupons"
            :key="coupon.couponId"
            :coupon="coupon"
            mode="claim"
            :action-text="claimActionText(coupon)"
            :action-disabled="!coupon.canClaim"
            :action-loading="claimingId === coupon.couponId"
            @action="onClaim(coupon)"
          />
        </div>
        <common-coupon-empty
          v-else
          :description="claimableError || '暂无可领取的优惠券'"
        >
          <van-button
            v-if="claimableError"
            size="small"
            round
            plain
            type="primary"
            @click="refreshCurrent"
          >
            重新加载
          </van-button>
        </common-coupon-empty>
      </template>

      <template v-else-if="currentState">
        <div
          v-if="currentState.loading && !currentState.list.length"
          class="coupon-skeleton"
        >
          <van-skeleton
            v-for="n in 2"
            :key="n"
            title
            :row="3"
            class="coupon-skeleton__item"
          />
        </div>
        <template v-else-if="currentState.list.length">
          <div class="coupon-items">
            <common-coupon-item
              v-for="coupon in currentState.list"
              :key="coupon.memberCouponId"
              :coupon="coupon"
              mode="wallet"
              :status-text="
                coupon.status === 0
                  ? '可使用'
                  : memberCouponStatusText(coupon.status)
              "
              :action-text="coupon.status === 0 ? '去使用' : ''"
              @action="goUse"
            />
          </div>
          <div
            v-if="!currentState.finished && currentState.list.length < currentState.count"
            class="coupon-load-more"
          >
            <button
              type="button"
              class="coupon-load-more__btn"
              :disabled="currentState.loading"
              @click="onLoadMore"
            >
              <van-loading
                v-if="currentState.loading"
                size="14"
                color="currentColor"
                class="coupon-load-more__loading"
              />
              <span>{{ currentState.loading ? '加载中...' : '加载更多' }}</span>
            </button>
          </div>
          <p v-else class="coupon-no-more">没有更多了</p>
        </template>
        <common-coupon-empty
          v-else
          :description="
            activeTab === 'unused'
              ? '暂无可使用的优惠券，去领券中心看看吧'
              : activeTab === 'used'
                ? '暂无已使用的优惠券'
                : '暂无已过期的优惠券'
          "
        >
          <van-button
            v-if="activeTab === 'unused'"
            size="small"
            round
            type="primary"
            @click="switchTab('claim')"
          >
            去领券
          </van-button>
        </common-coupon-empty>
      </template>
    </div>
  </div>
</template>

<style scoped lang="less">
.mobile-coupons {
  padding-bottom: 20px;
}

.coupon-hero {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  box-sizing: border-box;
  overflow: hidden;
  margin: 12px 15px 0;
  padding: 16px 16px;
  border-radius: 16px;
  background:
    radial-gradient(circle at 88% 14%, rgba(255, 255, 255, 0.24), transparent 36%),
    linear-gradient(120deg, #ff8a4c 0%, #ff5a4f 48%, #f43f5e 100%);
  color: #fff;
  box-shadow: 0 8px 20px rgba(244, 63, 94, 0.18);

  &__main {
    position: relative;
    z-index: 1;
    min-width: 0;
  }

  &__eyebrow {
    display: inline-block;
    padding: 2px 7px;
    border: 1px solid rgba(255, 255, 255, 0.3);
    border-radius: 999px;
    background: rgba(255, 255, 255, 0.14);
    font-size: 9px;
    font-weight: 600;
    letter-spacing: 1px;
    line-height: 1.5;
  }

  &__title {
    margin: 5px 0 0;
    font-size: 20px;
    font-weight: 700;
    line-height: 1.3;
  }

  &__desc {
    margin: 4px 0 0;
    color: rgba(255, 255, 255, 0.86);
    font-size: 11px;
    line-height: 1.4;
  }

  &__stats {
    position: relative;
    z-index: 1;
    display: flex;
    flex: none;
    align-items: center;
    gap: 10px;
    padding: 8px 11px;
    border: 1px solid rgba(255, 255, 255, 0.22);
    border-radius: 12px;
    background: rgba(255, 255, 255, 0.14);
    backdrop-filter: blur(8px);
  }

  &__stat {
    display: flex;
    flex-direction: column;
    align-items: center;
    min-width: 38px;

    strong {
      font-size: 19px;
      font-weight: 700;
      line-height: 1.1;
      font-variant-numeric: tabular-nums;
    }

    span {
      margin-top: 3px;
      color: rgba(255, 255, 255, 0.86);
      font-size: 10px;
      white-space: nowrap;
    }
  }

  &__divider {
    width: 1px;
    height: 26px;
    background: rgba(255, 255, 255, 0.28);
  }

  &__circle {
    position: absolute;
    border-radius: 50%;
    background: rgba(255, 255, 255, 0.08);
    pointer-events: none;

    &--one {
      top: -46px;
      right: 12%;
      width: 110px;
      height: 110px;
    }

    &--two {
      right: -34px;
      bottom: -62px;
      width: 140px;
      height: 140px;
    }
  }
}

.coupon-tabs-wrap {
  position: sticky;
  top: 0;
  z-index: 20;
  padding: 12px 15px 0;
  background-color: var(--bomaos-back);
}

.coupon-tabs {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 4px;
  border-radius: 12px;
  background: var(--bomaos-background-color);
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.04);
}

.coupon-tab {
  display: inline-flex;
  flex: 1;
  align-items: center;
  justify-content: center;
  gap: 3px;
  min-width: 0;
  height: 34px;
  padding: 0 2px;
  border: 0;
  border-radius: 9px;
  background: transparent;
  color: var(--bomaos-text-color-2);
  font-family: inherit;
  font-size: 13px;
  font-weight: 500;
  white-space: nowrap;
  cursor: pointer;
  transition:
    background-color 0.2s ease,
    color 0.2s ease;

  em {
    font-style: normal;
    font-size: 10px;
    opacity: 0.85;
  }

  &.active {
    background: color-mix(in srgb, var(--bomaos-color-primary) 12%, var(--bomaos-background-color));
    color: var(--bomaos-color-primary);
    font-weight: 600;
    box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--bomaos-color-primary) 28%, transparent);
  }
}

.coupon-panel__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 13px 18px 8px;

  &-main {
    min-width: 0;

    h3 {
      margin: 0;
      color: var(--bomaos-text-color);
      font-size: 14px;
      font-weight: 600;
      line-height: 1.4;
    }

    p {
      margin: 2px 0 0;
      color: var(--bomaos-text-color-3);
      font-size: 11px;
      line-height: 1.4;
    }
  }
}

.coupon-refresh-btn {
  display: inline-flex;
  flex: none;
  align-items: center;
  gap: 4px;
  height: 28px;
  padding: 0 10px;
  border: var(--bomaos-border-color);
  border-radius: 999px;
  background: var(--bomaos-background-color);
  color: var(--bomaos-text-color-2);
  font-family: inherit;
  font-size: 11px;
  cursor: pointer;

  &:active:not(:disabled) {
    opacity: 0.8;
  }

  &.is-loading svg {
    animation: coupon-spin 0.8s linear infinite;
  }
}

@keyframes coupon-spin {
  to {
    transform: rotate(360deg);
  }
}

.coupon-panel__body {
  padding: 0 15px;

  :deep(.coupon-item) {
    background: var(--bomaos-background-color);
  }

  :deep(.coupon-item__notch) {
    background: var(--bomaos-back);
  }
}

.coupon-skeleton {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.coupon-skeleton__item {
  padding: 12px;
  border-radius: 14px;
  background: var(--bomaos-background-color);
}

.coupon-items {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.coupon-load-more {
  display: flex;
  justify-content: center;
  padding-top: 14px;

  &__btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 5px;
    height: 34px;
    padding: 0 22px;
    border: var(--bomaos-border-color);
    border-radius: 999px;
    background: var(--bomaos-background-color);
    color: var(--bomaos-text-color-2);
    font-family: inherit;
    font-size: 12px;
    cursor: pointer;

    &:active:not(:disabled) {
      opacity: 0.8;
    }
  }

  &__loading {
    flex: none;
  }
}

.coupon-no-more {
  margin: 14px 0 0;
  color: var(--bomaos-text-color-3);
  font-size: 11px;
  text-align: center;
}

@media (max-width: 350px) {
  .coupon-tab {
    font-size: 12px;
  }

  .coupon-hero__title {
    font-size: 18px;
  }
}
</style>
