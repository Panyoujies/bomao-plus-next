<script setup lang="ts">
import {showLoadingToast, closeToast, showNotify} from "vant";
import type {OrdersDto} from "~/api/income/orders/model";
import {remindOrder} from "~/api/income/orders";
import {useSettingStore} from "~/store/useSettingStore";
import {formatAmount, getNameAndColor, getPaymentName, getShippingTypeName} from "~/utils/common-util";
import {formatOrderCountdown, getOrderPaymentDeadline} from "~/utils/order-payment";

const emit = defineEmits<{
  (e: 'done', data: OrdersDto): void;
  (e: 'changed'): void;
}>();

const props = defineProps<{
  data: OrdersDto;
}>();

const settingStore = useSettingStore();
const reviewEnabled = computed(
    () => Number(settingStore.setting?.enableProductReview ?? 1) === 1
);

const status = computed(() => Number(props.data?.status ?? 0));
const isUnpaid = computed(() => status.value === 0);
const isRefunded = computed(() => [1000, 1001].includes(status.value));
const isPhysical = computed(() => Number(props.data?.shippingType) === 2);
const isAutoDelivery = computed(() => Number(props.data?.shippingType) === 0);

const statusText = computed(() => {
  switch (status.value) {
    case 0:
      return '待付款';
    case 1:
      return '已付款';
    case 2:
      return '待发货';
    case 3:
      return '已完成';
    case 4:
      return '已取消';
    case 1000:
      return '已退款';
    case 1001:
      return '部分退款';
    default:
      return '已付款';
  }
});

const statusType = computed<'info' | 'success' | 'warning' | 'error'>(() => {
  switch (status.value) {
    case 0:
    case 1000:
    case 1001:
      return 'error';
    case 2:
      return 'warning';
    case 4:
      return 'info';
    case 3:
      return 'success';
    default:
      return 'success';
  }
});

const productSpec = computed(() =>
    props.data?.specText || props.data?.skuName || props.data?.categoryName || ''
);

const productMeta = computed(() =>
    [productSpec.value, `x${props.data?.number ?? 1}`]
        .filter(Boolean)
        .join(' · ')
);

const paymentInfo = computed(() =>
    getNameAndColor(props.data?.paymentType as string)
);
const paymentName = computed(() =>
    isUnpaid.value
        ? '未支付'
        : getPaymentName(props.data?.paymentType, props.data?.paymentName, '在线支付')
);
const shippingName = computed(() => getShippingTypeName(props.data?.shippingType));

const primaryActionText = computed(() => {
  if (isPhysical.value) {
    return status.value === 3 ? '查看物流' : '订单详情';
  }
  if (!isUnpaid.value && !isRefunded.value && props.data?.cardSecretInfo) {
    return '查看卡密';
  }
  return '订单详情';
});

const reviewEnabledState = computed(
    () => reviewEnabled.value &&
        !isRefunded.value &&
        (status.value === 3 || (status.value === 1 && isAutoDelivery.value))
);
const showReview = ref(false);
const reviewed = ref(Boolean(props.data?.reviewed));
watch(() => props.data?.reviewed, (value) => {
  reviewed.value = Boolean(value);
});
const onReviewSuccess = () => {
  reviewed.value = true;
  emit('changed');
};

/* 未支付订单支付倒计时 */
const now = ref(0);
const mounted = ref(false);
let countdownTimer: number | null = null;
const paymentDeadline = computed(() => getOrderPaymentDeadline(props.data));
const remainingMs = computed(() =>
    mounted.value && paymentDeadline.value ? paymentDeadline.value - now.value : 0
);
const unpaidExpired = computed(
    () => mounted.value && isUnpaid.value && paymentDeadline.value > 0 && remainingMs.value <= 0
);
const countdownText = computed(() =>
    mounted.value && paymentDeadline.value ? formatOrderCountdown(remainingMs.value) : ''
);
const showCountdown = computed(() => isUnpaid.value && paymentDeadline.value > 0);

const tick = () => {
  now.value = Date.now();
};
const startTimer = () => {
  if (countdownTimer !== null || typeof window === 'undefined') return;
  tick();
  countdownTimer = window.setInterval(tick, 1000);
};
const stopTimer = () => {
  if (countdownTimer !== null) {
    clearInterval(countdownTimer);
    countdownTimer = null;
  }
};

onMounted(() => {
  mounted.value = true;
  if (isUnpaid.value) {
    startTimer();
  }
});
onUnmounted(stopTimer);
watch(isUnpaid, (value) => {
  if (!mounted.value) return;
  if (value) startTimer();
  else stopTimer();
});

/* 催促发货 */
const promptLoading = ref(false);
const onRemind = () => {
  if (promptLoading.value) return;
  promptLoading.value = true;
  showLoadingToast({
    duration: 0,
    forbidClick: true,
    message: '正在催促发货...'
  });
  remindOrder(props.data.orderId as number)
      .then((message) => {
        closeToast();
        promptLoading.value = false;
        showNotify({type: 'success', message: message || '已提醒卖家尽快发货'});
        emit('changed');
      })
      .catch((error: any) => {
        closeToast();
        promptLoading.value = false;
        showNotify({type: 'warning', message: error?.message || '催促失败，请稍后重试'});
      });
};

const canRemind = computed(
    () => [1, 2].includes(Number(props.data?.shippingType)) && status.value === 2
);

const reorderLoading = ref(false);
const reorder = () => {
  if (!props.data?.uniqueLink || reorderLoading.value) return;
  reorderLoading.value = true;
  navigateTo({
    path: '/product/' + props.data.uniqueLink,
    query: props.data.skuId ? {sku: String(props.data.skuId)} : undefined
  }).finally(() => {
    reorderLoading.value = false;
  });
};

onMounted(() => {
  const cover = props.data?.coverImage;
  if (cover) {
    const img = new Image();
    img.src = cover;
  }
});
</script>

<template>
  <article
      class="order-card"
      :class="{ 'is-unpaid': isUnpaid, 'is-expired': isUnpaid && unpaidExpired }"
  >
    <div class="order-card__header">
      <span class="order-card__no">订单号 {{ data?.orderId || '-' }}</span>
      <span class="order-status" :class="`order-status--${statusType}`">{{ statusText }}</span>
    </div>

    <div class="order-card__product">
      <div class="order-card__cover">
        <n-image
            v-if="data?.coverImage"
            width="64"
            height="64"
            object-fit="cover"
            :src="data.coverImage"
            :preview-disabled="true"
        />
        <span v-else class="order-card__cover-placeholder">
          <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor"
               stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <rect x="3" y="4" width="18" height="16" rx="2.5"/>
            <path d="m4 16 5-5 4 4 3-3 4 4"/>
            <circle cx="9" cy="9" r="1.5"/>
          </svg>
        </span>
      </div>
      <div class="order-card__info">
        <nuxt-link
            v-if="data?.uniqueLink"
            :to="'/product/' + data.uniqueLink"
            class="order-card__title"
        >
          {{ data?.productName || '未命名商品' }}
        </nuxt-link>
        <span v-else class="order-card__title">{{ data?.productName || '未命名商品' }}</span>
        <div v-if="productMeta" class="order-card__meta">{{ productMeta }}</div>
        <div class="order-card__tags">
          <span class="order-card__tag">{{ shippingName }}</span>
          <span class="order-card__time">{{ data?.createTime || '-' }}</span>
        </div>
      </div>
    </div>

    <div class="order-card__summary">
      <div class="order-card__summary-item">
        <span class="label">订单金额</span>
        <span class="amount"><small>¥</small>{{ formatAmount(data?.totalAmount) }}</span>
      </div>
      <div class="order-card__summary-item order-card__summary-item--right">
        <span class="label">付款方式</span>
        <span class="pay-method">
          <img
              v-if="!isUnpaid && paymentInfo?.icon"
              :src="paymentInfo.icon"
              alt=""
              class="pay-method__icon"
          />
          {{ paymentName }}
        </span>
      </div>
    </div>

    <div
        v-if="showCountdown"
        class="order-card__countdown"
        :class="{ 'is-expired': unpaidExpired }"
    >
      <span class="order-card__countdown-dot"/>
      <span>
        {{ unpaidExpired
          ? '支付已超时，请重新下单'
          : `剩余支付时间 ${countdownText}` }}
      </span>
    </div>

    <div class="order-card__footer">
      <button
          v-if="canRemind"
          type="button"
          class="order-btn order-btn--ghost"
          :disabled="promptLoading"
          @click="onRemind"
      >
        {{ promptLoading ? '催促中...' : '催促发货' }}
      </button>
      <button
          v-if="isUnpaid && data?.uniqueLink"
          type="button"
          class="order-btn order-btn--ghost"
          :disabled="reorderLoading"
          @click="reorder"
      >
        重新下单
      </button>
      <button
          v-if="reviewEnabledState"
          type="button"
          class="order-btn order-btn--ghost"
          :disabled="reviewed"
          @click="showReview = true"
      >
        {{ reviewed ? '已评价' : '评价' }}
      </button>
      <button
          type="button"
          class="order-btn order-btn--primary"
          @click="emit('done', data)"
      >
        {{ primaryActionText }}
      </button>
    </div>
  </article>

  <common-product-review-form
      v-model:show="showReview"
      :order="data"
      @success="onReviewSuccess"
  />
</template>

<style scoped lang="less">
.order-card {
  position: relative;
  padding: 14px;
  border: var(--bomaos-border-color);
  border-radius: 14px;
  background: var(--bomaos-background-color);
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.03);

  &.is-unpaid {
    border-color: color-mix(in srgb, var(--bomaos-color-primary) 32%, transparent);
    background: color-mix(in srgb, var(--bomaos-color-primary) 3%, var(--bomaos-background-color));
  }

  &.is-unpaid.is-expired {
    border-color: var(--bomaos-gray-4);
    background: var(--bomaos-background-color);
  }
}

.order-card__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.order-card__no {
  min-width: 0;
  overflow: hidden;
  color: var(--bomaos-text-color-3);
  font-size: 11px;
  line-height: 1.4;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.order-status {
  display: inline-flex;
  flex: none;
  align-items: center;
  height: 22px;
  padding: 0 9px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 600;
  line-height: 1;
}

.order-status--info {
  background: rgba(32, 128, 240, 0.12);
  color: #2080f0;
}

.order-status--success {
  background: rgba(24, 160, 88, 0.12);
  color: #18a058;
}

.order-status--warning {
  background: rgba(240, 160, 32, 0.14);
  color: #f0a020;
}

.order-status--error {
  background: rgba(208, 48, 80, 0.12);
  color: #d03050;
}

.order-card__product {
  display: flex;
  gap: 11px;
  margin-top: 12px;
}

.order-card__cover {
  flex: none;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 64px;
  height: 64px;
  overflow: hidden;
  border-radius: 12px;
  background: var(--bomaos-color-3);

  :deep(.n-image) {
    width: 64px;
    height: 64px;
    overflow: hidden;
    border-radius: 12px;
  }

  :deep(.n-image img) {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
}

.order-card__cover-placeholder {
  color: var(--bomaos-gray-6);
}

.order-card__info {
  flex: 1;
  min-width: 0;
}

.order-card__title {
  display: -webkit-box;
  margin: 0;
  overflow: hidden;
  color: var(--bomaos-text-color);
  font-size: 15px;
  font-weight: 600;
  line-height: 1.4;
  text-decoration: none;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}

.order-card__meta {
  margin-top: 4px;
  overflow: hidden;
  color: var(--bomaos-text-color-2);
  font-size: 12px;
  line-height: 1.5;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.order-card__tags {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-top: 5px;
}

.order-card__tag {
  display: inline-flex;
  flex: none;
  align-items: center;
  padding: 1px 6px;
  border-radius: 4px;
  background: var(--bomaos-color-2);
  color: var(--bomaos-color-primary);
  font-size: 10px;
  line-height: 1.5;
}

.order-card__time {
  min-width: 0;
  overflow: hidden;
  color: var(--bomaos-text-color-3);
  font-size: 11px;
  line-height: 1.5;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.order-card__summary {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-top: 12px;
  padding: 10px 12px;
  border-radius: 10px;
  background: var(--bomaos-gray-1);
}

.order-card__summary-item {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;

  .label {
    color: var(--bomaos-text-color-3);
    font-size: 11px;
    line-height: 1.3;
  }

  .amount {
    color: var(--bomaos-color-primary);
    font-size: 16px;
    font-variant-numeric: tabular-nums;
    font-weight: 700;
    line-height: 1.2;

    small {
      margin-right: 2px;
      font-size: 11px;
      font-weight: 500;
      opacity: 0.8;
    }
  }
}

.order-card__summary-item--right {
  align-items: flex-end;
  text-align: right;
}

.pay-method {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  color: var(--bomaos-text-color);
  font-size: 13px;
  font-weight: 500;
  line-height: 1.3;
}

.pay-method__icon {
  width: 16px;
  height: 16px;
  object-fit: contain;
}

.order-card__countdown {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-top: 10px;
  padding: 8px 10px;
  border-radius: 10px;
  background: color-mix(in srgb, var(--bomaos-color-primary) 8%, transparent);
  color: var(--bomaos-color-primary);
  font-size: 12px;
  font-weight: 500;
  line-height: 1.4;
}

.order-card__countdown.is-expired {
  background: var(--bomaos-gray-2);
  color: var(--bomaos-text-color-3);
}

.order-card__countdown-dot {
  flex: none;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: currentColor;
  animation: order-pulse 1.2s ease-in-out infinite;
}

.order-card__countdown.is-expired .order-card__countdown-dot {
  animation: none;
}

.order-card__footer {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 12px;
  padding-top: 11px;
  border-top: 1px dashed var(--bomaos-gray-4);
}

.order-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  min-width: 88px;
  height: 34px;
  padding: 0 16px;
  border: 1px solid transparent;
  border-radius: 999px;
  font-family: inherit;
  font-size: 13px;
  font-weight: 500;
  line-height: 1;
  white-space: nowrap;
  cursor: pointer;
  transition: opacity 0.15s ease, background-color 0.15s ease;
  -webkit-tap-highlight-color: transparent;

  &:active:not(:disabled) {
    opacity: 0.78;
  }

  &:disabled {
    cursor: not-allowed;
    opacity: 0.55;
  }
}

.order-btn--primary {
  background: var(--bomaos-color-primary);
  color: #fff;
  box-shadow: 0 3px 8px color-mix(in srgb, var(--bomaos-color-primary) 24%, transparent);
}

.order-btn--ghost {
  border-color: var(--bomaos-border-color);
  background: var(--bomaos-background-color);
  color: var(--bomaos-text-color-2);
}

@keyframes order-pulse {
  0%,
  100% {
    opacity: 1;
  }
  50% {
    opacity: 0.3;
  }
}

html.van-theme-dark .order-status--info {
  color: #70c0ff;
}

html.van-theme-dark .order-status--success {
  color: #63e2b7;
}

html.van-theme-dark .order-status--warning {
  color: #f2c97d;
}

html.van-theme-dark .order-status--error {
  color: #f28b9e;
}
</style>
