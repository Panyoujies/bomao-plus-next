<script setup lang="ts">
import { message } from 'ant-design-vue';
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

const statusTabs = [
  { key: 'unused' as const, status: 0, label: '可使用' },
  { key: 'used' as const, status: 1, label: '已使用' },
  { key: 'expired' as const, status: 2, label: '已过期' }
];

interface DesktopCouponsInitialData {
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
  states,
  pageSize,
  loadStatus,
  hydrateStatus,
  switchStatus
} = useMyCoupons();
const claimCenter = useCouponClaimable();
const {
  claimableCoupons,
  claimableLoading,
  claimableLoaded,
  claimableError,
  claimingId,
  loadClaimable,
  hydrateClaimable,
  claim
} = claimCenter;

const fetchInitialCoupons = async (): Promise<DesktopCouponsInitialData> => {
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
} = await useAsyncData('desktop_user_coupons_initial', fetchInitialCoupons, {
  default: (): DesktopCouponsInitialData => ({
    unused: null,
    used: null,
    expired: null,
    claimable: null
  })
});

const hydrateInitialCoupons = (
  payload?: DesktopCouponsInitialData | null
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

const switchTab = async (key: CouponTabKey) => {
  if (activeTab.value === key) {
    return;
  }
  activeTab.value = key;
  if (key === 'claim') {
    try {
      await loadClaimable();
    } catch (error: any) {
      message.error(error?.message || '获取优惠券失败');
    }
    return;
  }
  try {
    await switchStatus(tabStatusMap[key]);
  } catch (error: any) {
    message.error(error?.message || '获取优惠券失败');
  }
};

const onTabUpdate = (value: string | number) => {
  const key = String(value) as CouponTabKey;
  if (
    key === 'unused' ||
    key === 'used' ||
    key === 'expired' ||
    key === 'claim'
  ) {
    switchTab(key);
  }
};

const refreshStatus = async (status: number) => {
  try {
    await loadStatus(status, true);
  } catch (error: any) {
    message.error(error?.message || '获取优惠券失败');
  }
};

const refreshClaimable = async () => {
  try {
    await loadClaimable(true);
  } catch (error: any) {
    message.error(error?.message || '获取优惠券失败');
  }
};

const onLoadMore = async (status: number) => {
  try {
    await loadStatus(status, false);
  } catch (error: any) {
    message.error(error?.message || '加载失败');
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
    message.success('领取成功，已放入我的优惠券');
    await loadStatus(0, true).catch(() => undefined);
  } catch (error: any) {
    message.error(error?.message || '领取失败');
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
    message.error(error?.message || '获取优惠券失败');
  });
  loadStatus(1, true).catch(() => undefined);
  loadStatus(2, true).catch(() => undefined);
  loadClaimable(true).catch(() => undefined);
});
</script>

<template>
  <div class="user-coupons-page">
    <div class="coupon-hero">
      <div class="coupon-hero__main">
        <span class="coupon-hero__eyebrow">
          <svg viewBox="0 0 24 24" width="14" height="14" fill="none" aria-hidden="true">
            <path
              d="M3 8.5A2.5 2.5 0 0 1 5.5 6h13A2.5 2.5 0 0 1 21 8.5V10a2 2 0 0 0 0 4v1.5a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 15.5V14a2 2 0 0 0 0-4V8.5Z"
              stroke="currentColor"
              stroke-width="1.8"
              stroke-linejoin="round"
            />
            <path
              d="M13 7.5 10.5 16.5"
              stroke="currentColor"
              stroke-width="1.8"
              stroke-linecap="round"
              stroke-dasharray="2.2 2.4"
            />
          </svg>
          COUPON
        </span>
        <h2 class="coupon-hero__title">我的优惠券</h2>
        <p class="coupon-hero__desc">领取优惠券，下单时自动抵扣金额</p>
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
    <n-card :bordered="false" content-style="padding: 0;" style="margin-top: 15px">
      <n-tabs
        type="line"
        size="large"
        :value="activeTab"
        :bar-width="20"
        :tabs-padding="20"
        animated
        :pane-style="{ padding: '20px', width: 'auto' }"
        @update:value="onTabUpdate"
      >
        <n-tab-pane
          v-for="item in statusTabs"
          :key="item.key"
          :name="item.key"
        >
          <template #tab>
            <span class="coupon-tab-label">
              {{ item.label }}
              <em
                v-if="states[item.status].loaded"
                class="coupon-tab-count"
              >
                {{ states[item.status].count }}
              </em>
            </span>
          </template>

          <div class="coupon-pane__head">
            <p v-if="states[item.status].loaded">
              共 {{ states[item.status].count }} 张
            </p>
            <p v-else>加载中...</p>
            <n-button
              size="small"
              secondary
              :loading="states[item.status].loading"
              @click="refreshStatus(item.status)"
            >
              刷新
            </n-button>
          </div>

          <div class="coupon-panel__body">
            <div
              v-if="states[item.status].loading && !states[item.status].list.length"
              class="coupon-skeleton"
            >
              <n-skeleton v-for="n in 3" :key="n" height="96px" :sharp="false" />
            </div>
            <template v-else-if="states[item.status].list.length">
              <div class="coupon-items">
                <common-coupon-item
                  v-for="coupon in states[item.status].list"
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
                v-if="
                  !states[item.status].finished &&
                  states[item.status].list.length < states[item.status].count
                "
                class="coupon-load-more"
              >
                <n-button
                  secondary
                  :loading="states[item.status].loading"
                  :disabled="states[item.status].loading"
                  @click="onLoadMore(item.status)"
                >
                  加载更多
                </n-button>
              </div>
              <p v-else class="coupon-no-more">没有更多了</p>
            </template>
            <common-coupon-empty
              v-else
              :description="
                item.status === 0
                  ? '暂无可使用的优惠券，去领券中心看看吧'
                  : item.status === 1
                    ? '暂无已使用的优惠券'
                    : '暂无已过期的优惠券'
              "
            >
              <n-button
                v-if="item.status === 0"
                size="small"
                type="primary"
                @click="switchTab('claim')"
              >
                去领券
              </n-button>
            </common-coupon-empty>
          </div>
        </n-tab-pane>

        <n-tab-pane name="claim">
          <template #tab>
            <span class="coupon-tab-label">
              领券中心
              <em v-if="claimableLoaded" class="coupon-tab-count">
                {{ claimableCoupons.length }}
              </em>
            </span>
          </template>

          <div class="coupon-pane__head">
            <p>优惠券数量有限，先到先得</p>
            <n-button
              size="small"
              secondary
              :loading="claimableLoading"
              @click="refreshClaimable"
            >
              刷新
            </n-button>
          </div>

          <div class="coupon-panel__body">
            <div
              v-if="claimableLoading && !claimableCoupons.length"
              class="coupon-skeleton"
            >
              <n-skeleton v-for="n in 3" :key="n" height="96px" :sharp="false" />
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
              <n-button
                v-if="claimableError"
                size="small"
                secondary
                type="primary"
                @click="refreshClaimable"
              >
                重新加载
              </n-button>
            </common-coupon-empty>
          </div>
        </n-tab-pane>
      </n-tabs>
    </n-card>
  </div>
</template>

<style scoped lang="less">
.user-coupons-page {
  min-height: calc(100vh - 432px);
}

.coupon-hero {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 24px;
  box-sizing: border-box;
  overflow: hidden;
  padding: 26px 30px;
  border-radius: 16px;
  background:
    radial-gradient(circle at 86% 20%, rgba(255, 255, 255, 0.24), transparent 32%),
    linear-gradient(120deg, #ff8a4c 0%, #ff5a4f 46%, #f43f5e 100%);
  color: #fff;
  box-shadow: 0 12px 28px rgba(244, 63, 94, 0.18);

  &__main {
    position: relative;
    z-index: 1;
    min-width: 0;
  }

  &__eyebrow {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    padding: 3px 9px;
    border: 1px solid rgba(255, 255, 255, 0.3);
    border-radius: 999px;
    background: rgba(255, 255, 255, 0.14);
    font-size: 11px;
    font-weight: 600;
    letter-spacing: 1px;
    line-height: 1.4;
  }

  &__title {
    margin: 10px 0 0;
    font-size: 24px;
    font-weight: 700;
    line-height: 1.3;
  }

  &__desc {
    margin: 6px 0 0;
    color: rgba(255, 255, 255, 0.86);
    font-size: 13px;
    line-height: 1.5;
  }

  &__stats {
    position: relative;
    z-index: 1;
    display: flex;
    flex: none;
    align-items: center;
    gap: 24px;
    padding: 14px 24px;
    border: 1px solid rgba(255, 255, 255, 0.22);
    border-radius: 14px;
    background: rgba(255, 255, 255, 0.14);
    backdrop-filter: blur(8px);
  }

  &__stat {
    display: flex;
    flex-direction: column;
    align-items: center;
    min-width: 62px;

    strong {
      font-size: 26px;
      font-weight: 700;
      line-height: 1.1;
      font-variant-numeric: tabular-nums;
    }

    span {
      margin-top: 4px;
      color: rgba(255, 255, 255, 0.86);
      font-size: 12px;
    }
  }

  &__divider {
    width: 1px;
    height: 34px;
    background: rgba(255, 255, 255, 0.28);
  }

  &__circle {
    position: absolute;
    border-radius: 50%;
    background: rgba(255, 255, 255, 0.08);
    pointer-events: none;

    &--one {
      top: -54px;
      right: 18%;
      width: 150px;
      height: 150px;
    }

    &--two {
      right: -46px;
      bottom: -80px;
      width: 190px;
      height: 190px;
    }
  }
}

.coupon-tab-label {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.coupon-tab-count {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 18px;
  height: 18px;
  padding: 0 5px;
  border-radius: 999px;
  background: var(--bomaos-color-3);
  color: var(--bomaos-text-color-2);
  font-style: normal;
  font-size: 11px;
  font-weight: 500;
  line-height: 1;
}

.coupon-pane__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 14px;

  p {
    margin: 0;
    color: var(--bomaos-text-color-3);
    font-size: 12px;
    line-height: 1.4;
  }
}

.coupon-panel__body {
  padding: 0;
}

.coupon-skeleton {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.coupon-items {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.coupon-load-more {
  display: flex;
  justify-content: center;
  padding-top: 16px;
}

.coupon-no-more {
  margin: 16px 0 0;
  color: var(--bomaos-text-color-3);
  font-size: 12px;
  text-align: center;
}
:deep(.n-tabs .n-tabs-bar) {
  height: 4px;
  bottom: 8px !important;
  border-radius: 4px !important;
}

:deep(.n-tabs .n-tabs-tab-pad) {
  width: 20px;
}
</style>
