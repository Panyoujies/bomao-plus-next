<script setup lang="ts">
import {getNameAndColor, getPaymentName, getShippingTypeName, getShippingTypeTagType} from "~/utils/common-util";
import type {OrdersDto} from "~/api/income/orders/model";
import {remindOrder} from "~/api/income/orders";
import {messageLoading} from "~/utils/message-loading";
import {debounce} from "lodash-es";
import {useSettingStore} from "~/store/useSettingStore";

const emit = defineEmits<{
  (e: 'done', data: OrdersDto): void;
}>();

const props = defineProps<{
  data?: OrdersDto;
}>();

const settingStore = useSettingStore();
const reviewEnabled = computed(
    () => Number(settingStore.setting?.enableProductReview ?? 1) === 1
);
const showReview = ref(false);
const reviewed = ref(Boolean(props.data?.reviewed));
const canReview = computed(
    () =>
        reviewEnabled.value &&
        (Number(props.data?.status) === 3 ||
            (Number(props.data?.status) === 1 &&
                Number(props.data?.shippingType) === 0))
);

watch(
    () => props.data?.reviewed,
    (value) => {
      reviewed.value = Boolean(value);
    }
);

const onReviewSuccess = () => {
  reviewed.value = true;
};

/**
 * 手动发货中，催促发货
 */
const promptLoading = ref<boolean>(false);

/**
 * 催促订单发货
 * @param value
 */
const onPrompt = (value?: number) => {
  const hide = messageLoading('正在催促订单...', 0);
  remindOrder(value).then((d) => {
    hide();
    promptLoading.value = false;
    message.success(d)
  }).catch((error) => {
    hide();
    promptLoading.value = false;
    message.error(error.message)
  })
}

const onPromptHandler = debounce((value?: number) => {
  promptLoading.value = true;
  onPrompt(value);
}, 300); // 300ms 防抖

const paymentMeta = computed(() => {
  const meta = getNameAndColor(String(props.data?.paymentType ?? ''));
  return {
    name: getPaymentName(props.data?.paymentType, props.data?.paymentName, '-'),
    color: meta?.color || ''
  };
});

const statusMeta = computed(() => {
  const status = Number(props.data?.status ?? 0);
  if (status === 0) return { label: '待付款', tone: 'warning' };
  if (status === 2) return { label: '待发货', tone: 'warning' };
  if (status === 3) return { label: '已完成', tone: 'success' };
  if (status === 4) return { label: '已取消', tone: 'error' };
  if (status === 1000) return { label: '已退款', tone: 'error' };
  if (status === 1001) return { label: '部分退款', tone: 'error' };
  return { label: '已付款', tone: 'success' };
});

const productSpec = computed(() =>
  props.data?.specText || props.data?.skuName || props.data?.categoryName || ''
);

onBeforeUnmount(() => {
  promptLoading.value = false; // 清理状态
});
</script>

<template>
  <article class="order-card">
    <div class="order-card__main">
      <div class="order-card__cover">
        <a-avatar
            v-if="data?.coverImage"
            shape="square"
            :size="62"
            :src="data.coverImage"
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
        <div class="order-card__top">
          <nuxt-link :to="'/product/' + data?.uniqueLink" class="order-card__name">
            <n-ellipsis :line-clamp="2" :tooltip="false">
              {{ data?.productName }}
            </n-ellipsis>
          </nuxt-link>
          <span class="order-status-pill" :class="'is-' + statusMeta.tone">
            {{ statusMeta.label }}
          </span>
        </div>
        <div class="order-card__meta">
          <span class="order-card__meta-count">数量 x{{ data?.number }}</span>
          <span v-if="productSpec" class="order-card__meta-spec">· {{ productSpec }}</span>
        </div>
        <div class="order-card__id">订单号 {{ data?.orderId }}</div>
      </div>
    </div>

    <div class="order-card__stats">
      <div class="order-stat">
        <span>订单金额</span>
        <strong class="is-price">¥{{ Number(data?.totalAmount ?? 0).toFixed(2) }}</strong>
      </div>
      <div class="order-stat">
        <span>支付方式</span>
        <strong :style="{ color: paymentMeta?.color }">
          {{ paymentMeta?.name || data?.paymentType || '-' }}
        </strong>
      </div>
      <div class="order-stat is-time">
        <span>下单时间</span>
        <strong>{{ data?.createTime || '-' }}</strong>
      </div>
    </div>

    <div class="order-card__footer">
      <n-tag
          size="small"
          :bordered="false"
          :type="getShippingTypeTagType(data?.shippingType)"
      >
        {{ getShippingTypeName(data?.shippingType) }}
      </n-tag>
      <div class="order-card__actions">
        <n-button
            round
            secondary
            type="primary"
            size="small"
            :disabled="data?.shippingType === 2 ? [0, 1000, 1001].includes(data?.status as number) : [0, 2, 1000].includes(data?.status as number)"
            @click="emit('done', data);"
        >
          {{ data?.shippingType === 2 ? (data?.status === 3 ? '查看物流' : '订单详情') : '查看卡密' }}
        </n-button>
        <n-button
            v-if="canReview"
            round
            secondary
            type="warning"
            size="small"
            :disabled="reviewed"
            @click="showReview = true"
        >
          {{ reviewed ? '已评价' : '评价' }}
        </n-button>
        <n-button
            v-if="[1, 2].includes(data?.shippingType as number) && data?.status == 2"
            round
            secondary
            size="small"
            type="error"
            :loading="promptLoading"
            :disabled="promptLoading"
            @click="onPromptHandler(data?.orderId)"
        >
          催促发货
        </n-button>
      </div>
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
  box-sizing: border-box;
  height: 100%;
  padding: 14px;
  border: var(--bomaos-border-color);
  border-radius: 16px;
  background: var(--bomaos-background-color);
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.03);
  transition: box-shadow 0.18s ease, transform 0.18s ease;

  &:hover {
    box-shadow: 0 8px 22px -12px rgba(0, 0, 0, 0.18);
    transform: translateY(-1px);
  }
}

.order-card__main {
  display: flex;
  align-items: flex-start;
  gap: 11px;
}

.order-card__cover {
  flex: none;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 62px;
  height: 62px;
  overflow: hidden;
  border-radius: 12px;
  background: var(--bomaos-gray-1);

  :deep(.ant-avatar) {
    border-radius: 12px;
  }

  :deep(.ant-avatar img) {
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

.order-card__top {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
}

.order-card__name {
  display: block;
  flex: 1;
  min-width: 0;
  color: var(--bomaos-color-dark);
  font-size: 14px;
  font-weight: 600;
  line-height: 1.45;
  text-decoration: none;

  &:hover {
    color: var(--bomaos-color-primary);
  }
}

.order-status-pill {
  flex: none;
  padding: 2px 8px;
  border-radius: 999px;
  background: var(--bomaos-gray-2);
  color: var(--bomaos-text-color-2);
  font-size: 10px;
  line-height: 1.5;

  &.is-success {
    background: rgba(24, 160, 88, 0.12);
    color: #18a058;
  }

  &.is-warning {
    background: rgba(240, 160, 32, 0.14);
    color: #d48806;
  }

  &.is-error {
    background: rgba(208, 48, 80, 0.12);
    color: #d03050;
  }
}

.order-card__meta {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: 4px;
  min-width: 0;
  margin-top: 5px;
  overflow: hidden;
  color: var(--bomaos-text-color-2);
  font-size: 12px;
  line-height: 1.45;
}

.order-card__meta-count {
  flex: none;
  white-space: nowrap;
}

.order-card__meta-spec {
  flex: 0 1 auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.order-card__id {
  margin-top: 4px;
  overflow: hidden;
  color: var(--bomaos-text-color-3);
  font-size: 11px;
  font-variant-numeric: tabular-nums;
  line-height: 1.4;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.order-card__stats {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
  margin-top: 12px;
  padding: 10px 11px;
  border-radius: 12px;
  background: var(--bomaos-gray-1);
}

.order-stat {
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
  align-items: center;
  justify-content: center;

  span {
    color: var(--bomaos-text-color-3);
    font-size: 10px;
    line-height: 1.4;
  }

  strong {
    color: var(--bomaos-text-color);
    font-size: 13px;
    font-variant-numeric: tabular-nums;
    font-weight: 600;
    line-height: 1.35;
    overflow-wrap: anywhere;

    &.is-price {
      color: #d03050;
      font-size: 15px;
      font-weight: 700;
    }
  }

  &.is-time strong {
    color: var(--bomaos-text-color-2);
    font-size: 11px;
    font-weight: 400;
    text-align: center;
  }
}

.order-card__footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
  margin-top: 11px;
  padding-top: 10px;
  border-top: var(--bomaos-border-color);
}

.order-card__actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
}
</style>
