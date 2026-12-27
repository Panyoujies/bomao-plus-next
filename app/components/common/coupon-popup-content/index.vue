<script setup lang="ts">
import type { CouponTemplate } from '~/api/coupon';

const props = defineProps<{
  coupons: CouponTemplate[];
  remainingCount: number;
  claimingId: number | null;
  batchClaiming: boolean;
}>();

const emit = defineEmits<{
  (e: 'close'): void;
  (e: 'claim', coupon: CouponTemplate): void;
  (e: 'claim-all'): void;
}>();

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
</script>

<template>
  <div class="coupon-popup-card" role="dialog" aria-label="领取优惠券">
    <button
      type="button"
      class="coupon-popup-card__close"
      aria-label="关闭"
      @click="emit('close')"
    >
      <van-icon name="cross" />
    </button>

    <div class="coupon-popup-hero">
      <span class="coupon-popup-hero__badge">
        <svg viewBox="0 0 24 24" width="13" height="13" fill="none" aria-hidden="true">
          <path
            d="M12 3.5 14.2 9l5.8.5-4.4 3.8 1.4 5.7L12 16l-5 3 1.4-5.7L4 9.5 9.8 9 12 3.5Z"
            stroke="currentColor"
            stroke-width="1.8"
            stroke-linejoin="round"
          />
        </svg>
        限时福利
      </span>
      <h2 class="coupon-popup-hero__title">领券立减</h2>
      <p class="coupon-popup-hero__desc">
        领取优惠券，下单时自动抵扣金额
      </p>
      <div class="coupon-popup-hero__deco" aria-hidden="true">
        <span class="deco-circle deco-circle--one"></span>
        <span class="deco-circle deco-circle--two"></span>
        <svg class="deco-ticket" viewBox="0 0 120 72" fill="none">
          <path
            d="M8 14a8 8 0 0 1 8-8h88a8 8 0 0 1 8 8v10a8 8 0 0 0 0 16v10a8 8 0 0 1-8 8H16a8 8 0 0 1-8-8V40a8 8 0 0 0 0-16V14Z"
            stroke="currentColor"
            stroke-width="3"
            stroke-linejoin="round"
          />
          <path
            d="M72 12 56 52"
            stroke="currentColor"
            stroke-width="3"
            stroke-linecap="round"
            stroke-dasharray="4 5"
          />
        </svg>
      </div>
    </div>

    <div class="coupon-popup-body">
      <div class="coupon-popup-list">
        <common-coupon-item
          v-for="coupon in props.coupons"
          :key="coupon.couponId"
          :coupon="coupon"
          mode="claim"
          :action-text="claimActionText(coupon)"
          :action-disabled="!coupon.canClaim || props.batchClaiming"
          :action-loading="props.claimingId === coupon.couponId"
          @action="emit('claim', coupon)"
        />
      </div>

      <div class="coupon-popup-actions">
        <button
          v-if="props.remainingCount > 1"
          type="button"
          class="coupon-popup-all-btn"
          :disabled="props.batchClaiming || props.claimingId !== null"
          @click="emit('claim-all')"
        >
          <van-loading
            v-if="props.batchClaiming"
            size="14"
            color="currentColor"
            class="coupon-popup-all-btn__loading"
          />
          <span>
            {{
              props.batchClaiming
                ? '领取中...'
                : `一键领取全部（${props.remainingCount} 张）`
            }}
          </span>
        </button>
        <button
          type="button"
          class="coupon-popup-later-btn"
          @click="emit('close')"
        >
          {{ props.remainingCount === 0 ? '我知道了' : '稍后再说' }}
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped lang="less">
.coupon-popup-card {
  position: relative;
  box-sizing: border-box;
  width: 480px;
  overflow: hidden;
  border-radius: 22px;
  background: var(--bomaos-background-color);
  box-shadow: 0 24px 60px rgba(15, 23, 42, 0.28);
  line-height: 1.4;

  &__close {
    position: absolute;
    top: 12px;
    right: 12px;
    z-index: 4;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 30px;
    height: 30px;
    padding: 0;
    border: 1px solid rgba(255, 255, 255, 0.28);
    border-radius: 50%;
    background: rgba(255, 255, 255, 0.18);
    color: #fff;
    font-size: 14px;
    cursor: pointer;
    backdrop-filter: blur(6px);
    transition: background-color 0.2s ease;

    &:hover {
      background: rgba(255, 255, 255, 0.3);
    }
  }
}

.coupon-popup-hero {
  position: relative;
  overflow: hidden;
  padding: 22px 24px 28px;
  background:
    radial-gradient(circle at 82% 18%, rgba(255, 255, 255, 0.26), transparent 34%),
    linear-gradient(125deg, #ff9a5a 0%, #ff5a4f 46%, #f43f5e 100%);
  color: #fff;

  &::after {
    position: absolute;
    right: 0;
    bottom: -1px;
    left: 0;
    z-index: 2;
    height: 12px;
    background: radial-gradient(
        circle at 6px 12px,
        var(--bomaos-background-color) 0 6px,
        transparent 6.5px
      )
      repeat-x;
    background-size: 12px 12px;
    content: '';
  }

  &__badge {
    position: relative;
    z-index: 1;
    display: inline-flex;
    align-items: center;
    gap: 4px;
    padding: 3px 10px;
    border: 1px solid rgba(255, 255, 255, 0.3);
    border-radius: 999px;
    background: rgba(255, 255, 255, 0.16);
    font-size: 11px;
    font-weight: 600;
    letter-spacing: 0.5px;
    line-height: 1.5;
    backdrop-filter: blur(6px);
  }

  &__title {
    position: relative;
    z-index: 1;
    margin: 9px 0 0;
    font-size: 27px;
    font-weight: 800;
    letter-spacing: 0.5px;
    line-height: 1.25;
    text-shadow: 0 2px 10px rgba(180, 30, 50, 0.18);
  }

  &__desc {
    position: relative;
    z-index: 1;
    margin: 5px 0 0;
    color: rgba(255, 255, 255, 0.9);
    font-size: 13px;
    line-height: 1.5;
  }

  &__deco {
    position: absolute;
    inset: 0;
    pointer-events: none;
  }
}

.deco-circle {
  position: absolute;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.1);

  &--one {
    top: -46px;
    right: -18px;
    width: 140px;
    height: 140px;
  }

  &--two {
    right: 104px;
    bottom: -62px;
    width: 120px;
    height: 120px;
  }
}

.deco-ticket {
  position: absolute;
  top: 24px;
  right: 22px;
  width: 108px;
  height: 66px;
  color: rgba(255, 255, 255, 0.16);
  transform: rotate(-12deg);
}

.coupon-popup-body {
  padding: 14px 18px 18px;
  background: var(--bomaos-background-color);
}

.coupon-popup-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
  max-height: min(40vh, 336px);
  overflow-y: auto;
  padding: 2px;
  margin: -2px;
  -webkit-overflow-scrolling: touch;
}

.coupon-popup-actions {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-top: 14px;
}

.coupon-popup-all-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  box-sizing: border-box;
  width: 100%;
  height: 44px;
  padding: 0 16px;
  border: 0;
  border-radius: 999px;
  background: linear-gradient(125deg, #ff8a4c 0%, #ff4d5e 55%, #f43f5e 100%);
  color: #fff;
  font-family: inherit;
  font-size: 15px;
  font-weight: 600;
  letter-spacing: 0.2px;
  cursor: pointer;
  box-shadow: 0 8px 18px rgba(244, 63, 94, 0.24);
  transition:
    transform 0.15s ease,
    opacity 0.15s ease;

  &:active:not(:disabled) {
    opacity: 0.9;
    transform: scale(0.99);
  }

  &:disabled {
    opacity: 0.72;
    cursor: default;
  }

  &__loading {
    flex: none;
  }
}

.coupon-popup-later-btn {
  align-self: center;
  height: 34px;
  padding: 0 18px;
  border: 0;
  background: transparent;
  color: var(--bomaos-text-color-3);
  font-family: inherit;
  font-size: 13px;
  cursor: pointer;

  &:hover {
    color: var(--bomaos-text-color-2);
  }
}

@media (max-width: 768px) {
  .coupon-popup-card {
    width: min(368px, calc(100vw - 28px));
    border-radius: 20px;
  }

  .coupon-popup-hero {
    padding: 18px 18px 24px;

    &__title {
      font-size: 23px;
    }

    &__desc {
      font-size: 12px;
    }
  }

  .deco-ticket {
    top: 20px;
    right: 10px;
    width: 88px;
    height: 54px;
  }

  .coupon-popup-body {
    padding: 12px 14px 14px;
  }

  .coupon-popup-card__close {
    top: 10px;
    right: 10px;
    width: 28px;
    height: 28px;
  }

  .coupon-popup-all-btn {
    height: 42px;
    font-size: 14px;
  }
}
</style>
