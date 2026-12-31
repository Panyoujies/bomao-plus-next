<script setup lang="ts">
import type {OrdersDto} from "~/api/income/orders/model";
import {downloadTxtFile, formatAmount, getPaymentName, getShippingTypeName} from "~/utils/common-util";
import {copyToClip} from "~/utils/copy";

const emit = defineEmits<{
  (e: 'done'): void;
  (e: 'update:visible', visible: boolean): void;
}>();

const props = defineProps<{
  visible: boolean;
  data?: OrdersDto | null;
}>();

const status = computed(() => Number(props.data?.status ?? 0));
const isPhysical = computed(() => Number(props.data?.shippingType) === 2);
const isUnpaid = computed(() => status.value === 0);
const isRefunded = computed(() => [1000, 1001].includes(status.value));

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

const paymentName = computed(() =>
    isUnpaid.value
        ? '未支付'
        : getPaymentName(props.data?.paymentType, props.data?.paymentName, '在线支付')
);

const productSpec = computed(() =>
    props.data?.specText || props.data?.skuName || props.data?.categoryName || ''
);

const cardSecretList = computed(() =>
    String(props.data?.cardSecretInfo ?? '')
        .split(/\r?\n/)
        .map((item) => item.trim())
        .filter(Boolean)
);
const hasCardSecret = computed(() => cardSecretList.value.length > 0);
const copiedSecretIndex = ref(-1);
let copiedSecretTimer: ReturnType<typeof setTimeout> | null = null;

const markCopiedSecret = (index: number) => {
  copiedSecretIndex.value = index;
  if (copiedSecretTimer) {
    clearTimeout(copiedSecretTimer);
  }
  copiedSecretTimer = setTimeout(() => {
    copiedSecretIndex.value = -1;
    copiedSecretTimer = null;
  }, 1800);
};

onBeforeUnmount(() => {
  if (copiedSecretTimer) {
    clearTimeout(copiedSecretTimer);
    copiedSecretTimer = null;
  }
});
const canShowCardSecret = computed(
    () => !isPhysical.value && !isUnpaid.value && !isRefunded.value && hasCardSecret.value
);

const deliveryPlaceholder = computed(() => {
  if (isRefunded.value) {
    return '该订单已退款，交付内容不可查看。';
  }
  if (isUnpaid.value) {
    return '订单尚未支付，支付完成后会自动发放卡密。';
  }
  if (Number(props.data?.shippingType) === 1 || status.value === 2) {
    return '卖家尚未发货，请耐心等待。';
  }
  return '暂未生成卡密信息，如有疑问请联系客服。';
});

const updateVisible = (value: boolean) => {
  emit('update:visible', value);
};
const beforeClose = () => {
  updateVisible(false);
};

const copyText = async (text: string, successMessage: string) => {
  if (!text) {
    showNotify({type: 'warning', message: '暂无可复制内容'});
    return false;
  }
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
    } else {
      await copyToClip(text);
    }
    showNotify({type: 'success', message: successMessage});
    return true;
  } catch {
    try {
      await copyToClip(text);
      showNotify({type: 'success', message: successMessage});
      return true;
    } catch {
      showNotify({type: 'warning', message: '复制失败，请长按手动复制'});
      return false;
    }
  }
};

const copyCardSecret = async (secret: string, index: number) => {
  const copied = await copyText(secret, `第 ${index + 1} 条卡密已复制`);
  if (copied) {
    markCopiedSecret(index);
  }
};

const copyAllCardSecrets = () => {
  const list = cardSecretList.value;
  if (!list.length) {
    return;
  }
  copyText(list.join('\n'), list.length > 1 ? `已复制全部 ${list.length} 条卡密` : '卡密已复制');
};

const downloadCardSecret = () => {
  const content = cardSecretList.value.join('\n');
  if (!content) return;
  const orderId = String(props.data?.orderId ?? '').trim();
  const fileName = (orderId || '卡密').replace(/[\\/:*?"<>|]/g, '_');
  downloadTxtFile(content, `${fileName}.txt`);
};

const copyTracking = () => {
  if (!props.data?.trackingNumber) return;
  copyText(String(props.data.trackingNumber), '物流单号已复制');
};
</script>

<template>
  <van-popup
      teleport="body"
      :show="visible"
      position="bottom"
      round
      closeable
      safe-area-inset-bottom
      :before-close="beforeClose"
      class="order-detail-popup"
      :style="{ backgroundColor: 'var(--bomaos-background-color)' }"
  >
    <div v-if="data" class="order-detail">
      <div class="order-detail__handle" aria-hidden="true"/>
      <div class="order-detail__head">
        <div class="order-detail__title-wrap">
          <h3 class="order-detail__title">订单详情</h3>
          <span class="order-detail__status">{{ statusText }}</span>
        </div>
        <p class="order-detail__no">订单号 {{ data.orderId || '-' }}</p>
      </div>

      <div class="order-detail__body">
        <div class="order-detail__product">
          <div class="order-detail__cover">
            <n-image
                v-if="data.coverImage"
                width="60"
                height="60"
                object-fit="cover"
                :src="data.coverImage"
                :preview-disabled="true"
            />
            <span v-else class="order-detail__cover-placeholder">
              <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor"
                   stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <rect x="3" y="4" width="18" height="16" rx="2.5"/>
                <path d="m4 16 5-5 4 4 3-3 4 4"/>
                <circle cx="9" cy="9" r="1.5"/>
              </svg>
            </span>
          </div>
          <div class="order-detail__product-main">
            <div class="order-detail__product-name">{{ data.productName || '未命名商品' }}</div>
            <div v-if="productSpec" class="order-detail__product-spec">{{ productSpec }}</div>
            <div class="order-detail__product-meta">
              <span>{{ getShippingTypeName(data.shippingType) }}</span>
              <span>·</span>
              <span>数量 x{{ data.number ?? 1 }}</span>
            </div>
          </div>
          <div class="order-detail__price">¥{{ formatAmount(data.totalAmount) }}</div>
        </div>

        <template v-if="isPhysical">
          <section class="detail-card">
            <div class="detail-card__title">
              <span class="detail-card__bar"/>
              <span>收货信息</span>
            </div>
            <div class="detail-info-row">
              <span class="detail-info-row__label">收货人</span>
              <span class="detail-info-row__value">
                {{ data.receiverName || '-' }} {{ data.receiverPhone || '' }}
              </span>
            </div>
            <div class="detail-info-row">
              <span class="detail-info-row__label">收货地址</span>
              <span class="detail-info-row__value">{{ data.receiverAddress || '-' }}</span>
            </div>
            <div v-if="data.shippingCompany" class="detail-info-row">
              <span class="detail-info-row__label">物流公司</span>
              <span class="detail-info-row__value">{{ data.shippingCompany }}</span>
            </div>
            <div v-if="data.trackingNumber" class="detail-info-row">
              <span class="detail-info-row__label">物流单号</span>
              <span class="detail-info-row__value detail-info-row__value--action">
                <span>{{ data.trackingNumber }}</span>
                <button type="button" @click="copyTracking">复制</button>
              </span>
            </div>
            <div v-if="data.shippedTime" class="detail-info-row">
              <span class="detail-info-row__label">发货时间</span>
              <span class="detail-info-row__value">{{ data.shippedTime }}</span>
            </div>
            <div v-if="!data.shippingCompany && !data.trackingNumber" class="detail-empty">
              卖家尚未发货，请耐心等待发货后查看物流信息。
            </div>
          </section>
        </template>

        <template v-else>
          <section class="detail-card">
            <div class="detail-card__title">
              <span class="detail-card__bar"/>
              <span>卡密信息</span>
            </div>
            <template v-if="canShowCardSecret">
              <div class="card-secret-summary">
                <span class="card-secret-count">共 {{ cardSecretList.length }} 条卡密</span>
                <span class="card-secret-tip">点击任意一条即可复制</span>
              </div>
              <div class="card-secret-scroll" role="list">
                <button
                    v-for="(secret, index) in cardSecretList"
                    :key="index"
                    type="button"
                    role="listitem"
                    class="card-secret-item"
                    :class="{ 'is-copied': copiedSecretIndex === index }"
                    @click="copyCardSecret(secret, index)"
                >
                  <span class="card-secret-item__index">{{ String(index + 1).padStart(2, '0') }}</span>
                  <span class="card-secret-item__value">{{ secret }}</span>
                  <span class="card-secret-item__action">
                    <svg v-if="copiedSecretIndex === index" viewBox="0 0 24 24" width="14" height="14"
                         fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"
                         stroke-linejoin="round" aria-hidden="true">
                      <path d="m5 12.5 4.2 4.2L19 7"/>
                    </svg>
                    <svg v-else viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor"
                         stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                      <rect x="8" y="8" width="11" height="12" rx="2"/>
                      <path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>
                    </svg>
                    <span>{{ copiedSecretIndex === index ? '已复制' : '复制' }}</span>
                  </span>
                </button>
              </div>
              <div class="card-secret-actions">
                <button type="button" class="secret-btn secret-btn--primary" @click="copyAllCardSecrets">
                  <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor"
                       stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <rect x="8" y="8" width="11" height="12" rx="2"/>
                    <path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>
                  </svg>
                  {{ cardSecretList.length > 1 ? '复制全部卡密' : '复制卡密' }}
                </button>
                <button type="button" class="secret-btn" @click="downloadCardSecret">
                  <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor"
                       stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <path d="M12 4v11M7.5 10.5 12 15l4.5-4.5"/>
                    <path d="M5 19h14"/>
                  </svg>
                  下载卡密
                </button>
              </div>
            </template>
            <div v-else class="detail-empty">{{ deliveryPlaceholder }}</div>
          </section>
        </template>

        <section v-if="data.instructions" class="detail-card">
          <div class="detail-card__title">
            <span class="detail-card__bar"/>
            <span>使用说明</span>
          </div>
          <div class="detail-instructions">
            <common-view-md :content="data.instructions"/>
          </div>
        </section>

        <section class="detail-card detail-meta-card">
          <div class="detail-info-row">
            <span class="detail-info-row__label">订单号</span>
            <span class="detail-info-row__value">{{ data.orderId || '-' }}</span>
          </div>
          <div class="detail-info-row">
            <span class="detail-info-row__label">订单金额</span>
            <span class="detail-info-row__value detail-info-row__value--primary">
              ¥{{ formatAmount(data.totalAmount) }}
            </span>
          </div>
          <div class="detail-info-row">
            <span class="detail-info-row__label">支付方式</span>
            <span class="detail-info-row__value">{{ paymentName }}</span>
          </div>
          <div class="detail-info-row">
            <span class="detail-info-row__label">下单时间</span>
            <span class="detail-info-row__value">{{ data.createTime || '-' }}</span>
          </div>
          <div v-if="data.paymentTime" class="detail-info-row">
            <span class="detail-info-row__label">支付时间</span>
            <span class="detail-info-row__value">{{ data.paymentTime }}</span>
          </div>
        </section>
      </div>
    </div>
  </van-popup>
</template>

<style scoped lang="less">
.order-detail-popup {
  overflow: hidden;
  border-radius: 18px 18px 0 0 !important;
}

.order-detail {
  position: relative;
  display: flex;
  flex-direction: column;
  max-height: 86vh;
  background: var(--bomaos-background-color);
  color: var(--bomaos-text-color);
}

.order-detail__handle {
  width: 36px;
  height: 4px;
  margin: 9px auto 0;
  border-radius: 999px;
  background: var(--bomaos-gray-5);
}

.order-detail__head {
  flex: none;
  padding: 12px 56px 4px 18px;
}

.order-detail__title-wrap {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: 8px;
  min-width: 0;
  max-width: 100%;
  overflow: hidden;
}

.order-detail__title {
  flex: 0 1 auto;
  min-width: 0;
  margin: 0;
  overflow: hidden;
  color: var(--bomaos-text-color);
  font-size: 18px;
  font-weight: 700;
  line-height: 1.3;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.order-detail__status {
  flex: none;
  padding: 2px 8px;
  border-radius: 999px;
  background: var(--bomaos-color-2);
  color: var(--bomaos-color-primary);
  font-size: 11px;
  font-weight: 600;
  white-space: nowrap;
}

.order-detail__no {
  margin: 5px 0 0;
  color: var(--bomaos-text-color-3);
  font-size: 11px;
  line-height: 1.4;
}

.order-detail__body {
  flex: 1;
  min-height: 0;
  padding: 12px 16px 20px;
  overflow-y: auto;
  -webkit-overflow-scrolling: touch;
}

.order-detail__product {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px;
  border: var(--bomaos-border-color);
  border-radius: 14px;
  background: var(--bomaos-gray-1);
}

.order-detail__cover {
  flex: none;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 60px;
  height: 60px;
  overflow: hidden;
  border-radius: 11px;
  background: var(--bomaos-color-3);

  :deep(.n-image) {
    width: 60px;
    height: 60px;
    overflow: hidden;
    border-radius: 11px;
  }

  :deep(.n-image img) {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
}

.order-detail__cover-placeholder {
  color: var(--bomaos-gray-6);
}

.order-detail__product-main {
  flex: 1;
  min-width: 0;
}

.order-detail__product-name {
  overflow: hidden;
  color: var(--bomaos-text-color);
  font-size: 14px;
  font-weight: 600;
  line-height: 1.4;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.order-detail__product-spec {
  margin-top: 3px;
  overflow: hidden;
  color: var(--bomaos-text-color-2);
  font-size: 12px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.order-detail__product-meta {
  display: flex;
  align-items: center;
  gap: 4px;
  margin-top: 4px;
  color: var(--bomaos-text-color-3);
  font-size: 11px;
}

.order-detail__price {
  flex: none;
  color: var(--bomaos-color-primary);
  font-size: 15px;
  font-variant-numeric: tabular-nums;
  font-weight: 700;
}

.detail-card {
  margin-top: 12px;
  padding: 13px 13px 4px;
  border: var(--bomaos-border-color);
  border-radius: 14px;
  background: var(--bomaos-background-color);
}

.detail-meta-card {
  padding-bottom: 8px;
}

.detail-card__title {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 9px;
  color: var(--bomaos-text-color);
  font-size: 13px;
  font-weight: 600;
  line-height: 1.4;
}

.detail-card__bar {
  width: 3px;
  height: 13px;
  border-radius: 999px;
  background: var(--bomaos-color-primary);
}

.detail-info-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 14px;
  padding: 7px 0;
  font-size: 12px;
  line-height: 1.55;

  & + .detail-info-row {
    border-top: 1px dashed var(--bomaos-gray-3);
  }
}

.detail-info-row__label {
  flex: none;
  color: var(--bomaos-text-color-3);
}

.detail-info-row__value {
  min-width: 0;
  color: var(--bomaos-text-color);
  text-align: right;
  overflow-wrap: anywhere;
}

.detail-info-row__value--primary {
  color: var(--bomaos-color-primary);
  font-weight: 600;
}

.detail-info-row__value--action {
  display: inline-flex;
  align-items: center;
  gap: 8px;

  button {
    flex: none;
    padding: 2px 8px;
    border: 1px solid var(--bomaos-color-primary-border);
    border-radius: 999px;
    background: var(--bomaos-color-2);
    color: var(--bomaos-color-primary);
    font-family: inherit;
    font-size: 11px;
    cursor: pointer;
  }
}

.detail-empty {
  padding: 10px 0 14px;
  color: var(--bomaos-text-color-3);
  font-size: 12px;
  line-height: 1.7;
  text-align: center;
}

.card-secret-summary {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 8px;
}

.card-secret-count {
  color: var(--bomaos-color-primary);
  font-size: 12px;
  font-weight: 600;
}

.card-secret-tip {
  color: var(--bomaos-text-color-3);
  font-size: 11px;
}

.card-secret-scroll {
  max-height: min(42vh, 280px);
  overflow-y: auto;
  overscroll-behavior: contain;
  -webkit-overflow-scrolling: touch;
  padding-right: 3px;
  scrollbar-width: thin;
  scrollbar-color: var(--bomaos-gray-4) transparent;

  &::-webkit-scrollbar {
    width: 4px;
  }

  &::-webkit-scrollbar-thumb {
    border-radius: 999px;
    background: var(--bomaos-gray-4);
  }

  &::-webkit-scrollbar-track {
    background: transparent;
  }
}

.card-secret-item {
  display: flex;
  align-items: center;
  gap: 9px;
  box-sizing: border-box;
  width: 100%;
  margin-bottom: 8px;
  padding: 10px 10px 10px 9px;
  border: 1px solid var(--bomaos-border-color);
  border-radius: 11px;
  background: var(--bomaos-gray-1);
  color: var(--bomaos-text-color);
  font-family: inherit;
  text-align: left;
  cursor: pointer;
  transition:
    border-color 0.2s ease,
    background-color 0.2s ease,
    transform 0.15s ease;
  -webkit-tap-highlight-color: transparent;

  &:last-child {
    margin-bottom: 0;
  }

  &:active {
    transform: scale(0.995);
  }

  &:hover {
    border-color: var(--bomaos-color-primary-border);
  }

  &.is-copied {
    border-color: var(--bomaos-color-primary-border);
    background: var(--bomaos-color-2);

    .card-secret-item__action {
      background: var(--bomaos-color-primary);
      color: #fff;
    }
  }
}

.card-secret-item__index {
  display: inline-flex;
  flex: 0 0 28px;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border-radius: 9px;
  background: var(--bomaos-color-2);
  color: var(--bomaos-color-primary);
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 11px;
  font-weight: 700;
}

.card-secret-item__value {
  flex: 1;
  min-width: 0;
  color: var(--bomaos-text-color);
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 13px;
  line-height: 1.55;
  word-break: break-all;
  user-select: all;
}

.card-secret-item__action {
  display: inline-flex;
  flex: none;
  align-items: center;
  gap: 3px;
  height: 26px;
  padding: 0 8px;
  border-radius: 999px;
  background: var(--bomaos-background-color);
  color: var(--bomaos-color-primary);
  font-size: 11px;
  font-weight: 600;
  transition: background-color 0.2s ease, color 0.2s ease;
}

.card-secret-actions {
  display: flex;
  gap: 9px;
  padding: 10px 0 12px;
}

.secret-btn {
  display: inline-flex;
  flex: 1;
  align-items: center;
  justify-content: center;
  gap: 5px;
  height: 38px;
  border: var(--bomaos-border-color);
  border-radius: 11px;
  background: var(--bomaos-gray-1);
  color: var(--bomaos-text-color);
  font-family: inherit;
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;

  &:active {
    opacity: 0.8;
  }
}

.secret-btn--primary {
  border-color: transparent;
  background: var(--bomaos-color-primary);
  color: #fff;
  box-shadow: 0 4px 10px color-mix(in srgb, var(--bomaos-color-primary) 24%, transparent);
}

.detail-instructions {
  padding: 2px 0 10px;
  color: var(--bomaos-text-color-2);
  font-size: 13px;
  line-height: 1.75;
  overflow-wrap: anywhere;

  :deep(.markdown-body) {
    color: inherit;
    font-size: inherit;
    line-height: inherit;
  }

  :deep(.markdown-body > :first-child) {
    margin-top: 0;
  }

  :deep(.markdown-body > :last-child) {
    margin-bottom: 0;
  }

  :deep(.markdown-body img) {
    max-width: 100%;
    height: auto;
    border-radius: 8px;
  }
}
</style>
