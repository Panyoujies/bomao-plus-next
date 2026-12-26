<script setup lang="ts">
import {
  couponThresholdText,
  couponValueParts,
  formatCouponNumber,
  formatCouponTime
} from '~/utils/coupon';

interface CouponItemData {
  memberCouponId?: number;
  couponId?: number;
  title?: string | null;
  description?: string | null;
  discountType?: number | null;
  discountValue?: number | null;
  minOrderAmount?: number | null;
  expireTime?: string | null;
  validDays?: number | null;
  status?: number | null;
  usable?: boolean;
  unusableReason?: string;
  discountAmount?: number | null;
}

const props = withDefaults(
  defineProps<{
    coupon: CouponItemData;
    mode?: 'select' | 'claim' | 'wallet';
    selected?: boolean;
    disabled?: boolean;
    actionText?: string;
    actionDisabled?: boolean;
    actionLoading?: boolean;
    statusText?: string;
    showAction?: boolean;
  }>(),
  {
    mode: 'select',
    selected: false,
    disabled: false,
    actionText: '',
    actionDisabled: false,
    actionLoading: false,
    statusText: '',
    showAction: undefined
  }
);

const emit = defineEmits<{
  (e: 'select', coupon: CouponItemData): void;
  (e: 'action', coupon: CouponItemData): void;
}>();

const valueParts = computed(() => couponValueParts(props.coupon));
const threshold = computed(() => couponThresholdText(props.coupon));
const expireText = computed(() => formatCouponTime(props.coupon.expireTime));
const validDays = computed(() => Number(props.coupon.validDays ?? 0));
const discountAmountText = computed(() =>
  formatCouponNumber(props.coupon.discountAmount)
);
const showActionButton = computed(() =>
  props.showAction === undefined
    ? props.mode === 'claim' || Boolean(props.actionText)
    : props.showAction
);
const statusTone = computed(() => {
  if (props.statusText === '未使用') {
    return 'active';
  }
  if (props.statusText === '已使用' || props.statusText === '已过期') {
    return 'muted';
  }
  return 'brand';
});

const onSelect = () => {
  if (props.disabled) {
    return;
  }
  emit('select', props.coupon);
};

const onAction = () => {
  if (props.actionDisabled || props.actionLoading) {
    return;
  }
  emit('action', props.coupon);
};
</script>

<template>
  <div
    class="coupon-item"
    :class="{
      'is-selected': selected,
      'is-disabled': disabled,
      'is-wallet': mode === 'wallet',
      'has-action': showActionButton
    }"
    role="button"
    :tabindex="mode === 'select' && !disabled ? 0 : undefined"
    @click="onSelect"
    @keydown.enter="onSelect"
  >
    <div class="coupon-item__stub">
      <div class="coupon-item__value">
        <span class="coupon-item__num">{{ valueParts.value }}</span>
        <span class="coupon-item__unit">{{ valueParts.unit }}</span>
      </div>
      <div class="coupon-item__threshold">{{ threshold }}</div>
      <span class="coupon-item__notch coupon-item__notch--top" aria-hidden="true"></span>
      <span class="coupon-item__notch coupon-item__notch--bottom" aria-hidden="true"></span>
    </div>

    <div class="coupon-item__main">
      <div class="coupon-item__head">
        <div class="coupon-item__title">{{ coupon.title || '优惠券' }}</div>
        <span
          v-if="statusText"
          class="coupon-item__status"
          :class="`is-${statusTone}`"
        >
          {{ statusText }}
        </span>
      </div>
      <div v-if="coupon.description" class="coupon-item__desc">
        {{ coupon.description }}
      </div>
      <div class="coupon-item__meta">
        <template v-if="expireText">有效期至 {{ expireText }}</template>
        <template v-else-if="validDays > 0">领取后 {{ validDays }} 天内有效</template>
      </div>
      <div
        v-if="mode === 'select' && !disabled && Number(coupon.discountAmount ?? 0) > 0"
        class="coupon-item__saving"
      >
        本单可减 {{ discountAmountText }} 元
      </div>
      <div v-if="coupon.unusableReason" class="coupon-item__reason">
        {{ coupon.unusableReason }}
      </div>
    </div>

    <div v-if="mode === 'select'" class="coupon-item__selector">
      <span class="coupon-item__radio" :class="{ checked: selected }">
        <svg
          v-if="selected"
          viewBox="0 0 24 24"
          width="14"
          height="14"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="m5 12.5 4.2 4.2L19 7"
            stroke="currentColor"
            stroke-width="3"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
        </svg>
      </span>
    </div>

    <div v-if="showActionButton" class="coupon-item__action">
      <button
        type="button"
        class="coupon-action-btn"
        :disabled="actionDisabled || actionLoading"
        @click.stop="onAction"
      >
        <van-loading
          v-if="actionLoading"
          size="12"
          color="currentColor"
          class="coupon-action-btn__loading"
        />
        <span>{{ actionText }}</span>
      </button>
    </div>
  </div>
</template>

<style scoped lang="less">
.coupon-item {
  position: relative;
  display: flex;
  align-items: stretch;
  box-sizing: border-box;
  width: 100%;
  min-height: 96px;
  overflow: hidden;
  border: var(--bomaos-border-color);
  border-radius: 14px;
  background: var(--bomaos-back);
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.04);
  transition:
    border-color 0.2s ease,
    box-shadow 0.2s ease,
    transform 0.15s ease;

  &.is-select-clickable {
    cursor: pointer;
  }

  &:not(.is-wallet):not(.is-disabled) {
    cursor: pointer;
  }

  &.is-selected {
    border-color: var(--bomaos-color-primary);

    .coupon-item__stub {
      background: linear-gradient(135deg, #ff6d4a 0%, #ff3356 100%);
    }

    .coupon-item__radio {
      border-color: var(--bomaos-color-primary);
      background: var(--bomaos-color-primary);
      color: #fff;
    }
  }

  &:active:not(.is-disabled) {
    transform: scale(0.995);
  }

  &.is-disabled {
    .coupon-item__stub {
      background: linear-gradient(135deg, #c8ccd5 0%, #b0b6c2 100%);
    }

    .coupon-item__main {
      opacity: 0.72;
    }
  }
}

.coupon-item__stub {
  position: relative;
  display: flex;
  flex: 0 0 96px;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
  padding: 12px 6px;
  background: linear-gradient(135deg, #ff8a4c 0%, #ff4d5e 100%);
  color: #fff;
  text-align: center;
  transition: background 0.2s ease;

  &::after {
    position: absolute;
    top: 10px;
    right: 0;
    bottom: 10px;
    border-right: 1px dashed rgba(255, 255, 255, 0.5);
    content: '';
  }
}

.coupon-item__value {
  display: flex;
  align-items: baseline;
  justify-content: center;
  line-height: 1;
  white-space: nowrap;
}

.coupon-item__num {
  font-size: 30px;
  font-weight: 800;
  letter-spacing: -0.5px;
  font-variant-numeric: tabular-nums;
}

.coupon-item__unit {
  margin-left: 2px;
  font-size: 12px;
  font-weight: 600;
}

.coupon-item__threshold {
  margin-top: 7px;
  padding: 0 4px;
  color: rgba(255, 255, 255, 0.92);
  font-size: 11px;
  line-height: 1.35;
}

.coupon-item__notch {
  position: absolute;
  right: -6px;
  width: 12px;
  height: 12px;
  border-radius: 50%;
  background: var(--bomaos-background-color);

  &--top {
    top: -6px;
  }

  &--bottom {
    bottom: -6px;
  }
}

.coupon-item__main {
  display: flex;
  flex: 1;
  flex-direction: column;
  justify-content: center;
  min-width: 0;
  padding: 11px 8px 11px 14px;
  gap: 3px;
}

.coupon-item__head {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.coupon-item__title {
  overflow: hidden;
  color: var(--bomaos-text-color);
  font-size: 15px;
  font-weight: 600;
  line-height: 1.4;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.coupon-item__status {
  flex: none;
  padding: 1px 7px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 500;
  line-height: 1.5;
  white-space: nowrap;

  &.is-active {
    background: rgba(255, 77, 94, 0.1);
    color: #ff4d5e;
  }

  &.is-muted {
    background: var(--bomaos-color-3);
    color: var(--bomaos-text-color-3);
  }

  &.is-brand {
    background: color-mix(in srgb, var(--bomaos-color-primary) 12%, transparent);
    color: var(--bomaos-color-primary);
  }
}

.coupon-item__desc {
  display: -webkit-box;
  overflow: hidden;
  color: var(--bomaos-text-color-2);
  font-size: 12px;
  line-height: 1.45;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 1;
}

.coupon-item__meta {
  color: var(--bomaos-text-color-3);
  font-size: 11px;
  line-height: 1.4;
}

.coupon-item__saving {
  margin-top: 1px;
  color: #ff4d5e;
  font-size: 11px;
  font-weight: 600;
  line-height: 1.4;
}

.coupon-item__reason {
  margin-top: 1px;
  color: var(--bomaos-color-danger, #e5484d);
  font-size: 11px;
  line-height: 1.4;
}

.coupon-item__selector {
  display: flex;
  flex: none;
  align-items: center;
  padding-right: 12px;
}

.coupon-item__radio {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
  width: 20px;
  height: 20px;
  border: 1.5px solid var(--bomaos-text-color-3);
  border-radius: 50%;
  color: transparent;
  transition:
    border-color 0.15s ease,
    background-color 0.15s ease;
}

.coupon-item__action {
  display: flex;
  flex: none;
  align-items: center;
  padding-right: 10px;
}

.coupon-action-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 3px;
  min-width: 60px;
  height: 28px;
  padding: 0 10px;
  border: 0;
  border-radius: 999px;
  background: linear-gradient(135deg, #ff7a45 0%, #ff3b5c 100%);
  color: #fff;
  font-family: inherit;
  font-size: 12px;
  font-weight: 600;
  line-height: 1;
  white-space: nowrap;
  cursor: pointer;

  &:active:not(:disabled) {
    opacity: 0.86;
  }

  &:disabled {
    background: var(--bomaos-color-3, #eef0f4);
    color: var(--bomaos-text-color-3);
    cursor: default;
  }
}

.coupon-action-btn__loading {
  flex: none;
}

@media (max-width: 360px) {
  .coupon-item__stub {
    flex-basis: 84px;
  }

  .coupon-item__num {
    font-size: 26px;
  }

  .coupon-item__main {
    padding-left: 11px;
  }
}
</style>
