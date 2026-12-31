<script setup lang="ts">
import { message } from 'ant-design-vue';
import { showNotify } from 'vant';
import {
  claimCoupon,
  getProductClaimableCoupons,
  type CouponTemplate
} from '~/api/coupon';
import { formatCouponNumber } from '~/utils/coupon';

const props = withDefaults(
  defineProps<{
    productId: number | string;
    variant?: 'desktop' | 'mobile';
  }>(),
  { variant: 'desktop' }
);

const emit = defineEmits<{
  (e: 'claimed', coupon: CouponTemplate): void;
}>();

const route = useRoute();
const token = useCookie<string | null>('token');
const claimingId = ref<number | null>(null);

const numericProductId = computed(() => {
  const id = Number(props.productId);
  return Number.isFinite(id) && id > 0 ? id : 0;
});

const { data: claimableData, refresh: refreshClaimable } = await useAsyncData(
  `product_claimable_coupons_${numericProductId.value}`,
  async () => {
    if (numericProductId.value <= 0) {
      return [] as CouponTemplate[];
    }
    return await getProductClaimableCoupons(numericProductId.value).catch(
      () => [] as CouponTemplate[]
    );
  },
  { default: () => [] as CouponTemplate[] }
);

const coupons = ref<CouponTemplate[]>([]);

watch(
  claimableData,
  (list) => {
    coupons.value = (Array.isArray(list) ? list : [])
      .filter(
        (coupon) =>
          Boolean(coupon.canClaim) || Number(coupon.claimedCount ?? 0) > 0
      )
      .map((coupon) => ({ ...coupon }));
  },
  { immediate: true }
);

/** 领券标签文案：满 X 减 Y / 无门槛减 Y / 满 X 享 Y 折 */
const couponTagText = (coupon: CouponTemplate) => {
  const threshold = Number(coupon.minOrderAmount ?? 0);
  const value = formatCouponNumber(coupon.discountValue);
  const isDiscount = Number(coupon.discountType) === 1;
  if (Number.isFinite(threshold) && threshold > 0) {
    return isDiscount
      ? `满${formatCouponNumber(threshold)}享${value}折`
      : `满${formatCouponNumber(threshold)}减${value}`;
  }
  return isDiscount ? `无门槛${value}折` : `无门槛减${value}`;
};

const couponTitle = (coupon: CouponTemplate) => {
  const parts: string[] = [];
  if (coupon.title) {
    parts.push(coupon.title);
  }
  parts.push(couponTagText(coupon));
  if (coupon.description) {
    parts.push(coupon.description);
  }
  return parts.join(' · ');
};

const claimActionText = (coupon: CouponTemplate) => {
  if (coupon.canClaim) {
    return Number(coupon.claimedCount ?? 0) > 0 ? '再领一张' : '领取';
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

const notify = (
  type: 'success' | 'warning' | 'error',
  text: string
) => {
  if (props.variant === 'mobile') {
    showNotify({
      type: type === 'error' ? 'danger' : type,
      message: text
    });
    return;
  }
  if (type === 'error') {
    message.error(text);
  } else if (type === 'success') {
    message.success(text);
  } else {
    message.warning(text);
  }
};

const applyClaimedLocally = (couponId: number) => {
  const target = coupons.value.find(
    (item) => Number(item.couponId) === Number(couponId)
  );
  if (!target) {
    return null;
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
  return target;
};

const handleClaim = async (coupon: CouponTemplate) => {
  if (!coupon.canClaim || claimingId.value !== null) {
    return;
  }
  if (!token.value) {
    notify('warning', '请先登录后领取优惠券');
    await navigateTo({ path: '/login', query: { from: route.fullPath } });
    return;
  }
  claimingId.value = Number(coupon.couponId);
  try {
    await claimCoupon(coupon.couponId);
    const target = applyClaimedLocally(coupon.couponId);
    notify('success', '领取成功，已放入我的优惠券');
    emit('claimed', { ...coupon, ...(target ?? {}) });
  } catch (error: any) {
    notify('warning', error?.message || '领取失败');
    await refreshClaimable().catch(() => undefined);
  } finally {
    claimingId.value = null;
  }
};
</script>

<template>
  <div
    v-if="coupons.length"
    class="product-coupon-claims"
    :class="`is-${variant}`"
  >
    <div class="product-coupon-claims__list">
      <button
        v-for="coupon in coupons"
        :key="coupon.couponId"
        type="button"
        class="product-coupon-claims__pill"
        :class="{ 'is-claimed': !coupon.canClaim }"
        :disabled="!coupon.canClaim || claimingId !== null"
        :title="couponTitle(coupon)"
        :aria-label="`${couponTagText(coupon)} ${claimActionText(coupon)}`"
        @click="handleClaim(coupon)"
      >
        <svg viewBox="0 0 24 24" width="14" height="14" fill="none" aria-hidden="true">
          <path
            d="M3 8.5A2.5 2.5 0 0 1 5.5 6h13A2.5 2.5 0 0 1 21 8.5V10a2 2 0 0 0 0 4v1.5a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 15.5V14a2 2 0 0 0 0-4V8.5Z"
            stroke="currentColor"
            stroke-width="1.7"
            stroke-linejoin="round"
          />
          <path
            d="M13 7.5 10.5 16.5"
            stroke="currentColor"
            stroke-width="1.7"
            stroke-linecap="round"
            stroke-dasharray="2.2 2.4"
          />
        </svg>
        <span class="product-coupon-claims__text">{{ coupon.title || couponTagText(coupon) }}</span>
        <span class="product-coupon-claims__action">
          {{ claimingId === coupon.couponId ? '领取中' : claimActionText(coupon) }}
        </span>
      </button>
    </div>
  </div>
</template>

<style scoped lang="less">
.product-coupon-claims {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  box-sizing: border-box;
  width: 100%;
  margin-bottom: 15px;
  padding: 15px;
  border: var(--bomaos-border-color);
  border-radius: 12px;
  background: var(--bomaos-back, #fafbfc);

  &__list {
    display: flex;
    flex: 1;
    flex-wrap: wrap;
    gap: 8px;
    min-width: 0;
  }

  &__pill {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    box-sizing: border-box;
    max-width: 100%;
    height: 28px;
    padding: 0 4px 0 8px;
    border: 1px solid rgba(255, 77, 94, 0.28);
    border-radius: 8px;
    background: rgba(255, 77, 94, 0.05);
    color: #ff4d5e;
    font-family: inherit;
    font-size: 12px;
    line-height: 1;
    cursor: pointer;
    transition:
      border-color 0.2s ease,
      background-color 0.2s ease;

    > svg {
      flex: none;
      width: 14px;
      height: 14px;
    }

    &:hover:not(:disabled) {
      border-color: #ff4d5e;
      background: rgba(255, 77, 94, 0.1);
    }

    &:disabled {
      cursor: default;
    }
  }

  &__text {
    overflow: hidden;
    max-width: 180px;
    font-weight: 600;
    white-space: nowrap;
    text-overflow: ellipsis;
  }

  &__action {
    flex: none;
    box-sizing: border-box;
    height: 20px;
    padding: 0 7px;
    border-radius: 999px;
    background: #ff4d5e;
    color: #fff;
    font-size: 11px;
    font-weight: 600;
    line-height: 20px;
    white-space: nowrap;
  }

  &__pill.is-claimed {
    border-color: var(--bomaos-border-color);
    background: var(--bomaos-gray-1);
    color: var(--bomaos-text-color-2);

    .product-coupon-claims__action {
      padding: 0 2px;
      background: transparent;
      color: var(--bomaos-text-color-2);
      font-weight: 500;
    }
  }

  &.is-mobile {
    align-items: center;
    gap: 6px;
    margin-bottom: 12px;

    .product-coupon-claims__list {
      flex-wrap: nowrap;
      overflow-x: auto;
      padding-bottom: 2px;
      scrollbar-width: none;
      -webkit-overflow-scrolling: touch;

      &::-webkit-scrollbar {
        display: none;
      }
    }

    .product-coupon-claims__pill {
      flex: none;
      height: 26px;
      font-size: 11px;
    }

    .product-coupon-claims__text {
      max-width: none;
    }

    .product-coupon-claims__action {
      height: 18px;
      padding: 0 6px;
      font-size: 10px;
      line-height: 18px;
    }
  }
}
</style>
