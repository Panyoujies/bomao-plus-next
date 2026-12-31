<script setup lang="ts">
import type { PaymentResult } from '~/api/income/orders/model';
import { formatAmount, getNameAndColor, getPaymentName } from '~/utils/common-util';
import type { AgentPackage } from '~/api/marketing/agent-package/model';
import { checkOrder } from '~/api/income/orders';
import { showNotify } from 'vant';

const emit = defineEmits<{
  (e: 'done'): void;
  (e: 'update:visible', visible: boolean): void;
}>();

const props = defineProps<{
  // 弹窗是否打开
  visible: boolean;
  paymentResult: PaymentResult;
  agentPackage: AgentPackage;
}>();

const popupVisible = computed({
  get: () => props.visible,
  set: (value: boolean) => updateVisible(value)
});

/* 更新visible */
const updateVisible = (value: boolean) => {
  emit('update:visible', value);
};

const payMeta = computed(() => {
  const type = String(props.paymentResult?.paymentType || '');
  const meta = type ? getNameAndColor(type) : undefined;
  return {
    name: getPaymentName(type, props.paymentResult?.paymentName, '在线支付'),
    color: meta?.color || 'var(--bomaos-color-primary)',
    icon: meta?.icon || ''
  };
});

const intervalId = ref<number | null>(null); // 用于存储定时器 ID

const checkOrderPeriodically = async (orderId: number) => {
  checkOrder(orderId).then((d) => {
    showNotify({ type: 'success', message: d || '支付成功' });
    navigateTo('/user/orders');
  });
};

const startChecking = () => {
  if (intervalId.value === null && props.paymentResult.paymentType === 'alipay') {
    intervalId.value = setInterval(() => {
      checkOrderPeriodically(props.paymentResult.orderId);
    }, 1000); // 每秒调用一次
  }
};

const stopChecking = () => {
  if (intervalId.value !== null) {
    clearInterval(intervalId.value);
    intervalId.value = null;
  }
};

// 监听弹窗可见状态
watch(
  () => props.visible,
  (visible) => {
    if (visible) {
      startChecking();
    } else {
      stopChecking();
    }
  }
);

// 组件销毁时清除定时器
onUnmounted(() => {
  stopChecking();
});
</script>

<template>
  <van-popup
      teleport="body"
      v-model:show="popupVisible"
      position="bottom"
      round
      safe-area-inset-bottom
      :close-on-click-overlay="false"
      class="member-pay-popup"
      :style="{ backgroundColor: 'var(--bomaos-background-color)' }"
  >
    <div class="payment-sheet">
      <div class="payment-sheet__handle" aria-hidden="true"></div>
      <button
          type="button"
          class="payment-sheet__close"
          aria-label="关闭"
          @click="updateVisible(false)"
      >
        <van-icon name="cross"/>
      </button>

      <div class="payment-sheet__head">
        <div class="payment-sheet__icon" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor"
               stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
            <rect x="4" y="5" width="16" height="14" rx="2.5"/>
            <path d="M4 10h16M8 15h4"/>
          </svg>
        </div>
        <div class="payment-sheet__heading">
          <h3>{{ paymentResult.paymentType === 'alipay' ? '扫码支付' : '确认会员订单' }}</h3>
          <p>订单已创建，请尽快完成支付</p>
        </div>
      </div>

      <div v-if="paymentResult.paymentType === 'alipay'" class="payment-qr-card">
        <div class="payment-qr-code">
          <a-qrcode
              v-if="paymentResult?.paymentType == 'alipay'"
              :size="128"
              :icon-size="128 / 6"
              error-level="H"
              :value="paymentResult?.paymentUrl"
              :icon="payMeta.icon || undefined"
          />
        </div>
        <div class="payment-qr-info">
          <span class="payment-qr-label">扫码支付</span>
          <strong class="payment-qr-amount">
            {{ formatAmount(paymentResult?.totalAmount) }}<small>金额</small>
          </strong>
          <p>
            请使用
            <span :style="{ color: payMeta.color }">{{ payMeta.name }}</span>
            扫码完成支付
          </p>
        </div>
      </div>

      <div class="payment-summary-card">
        <div class="payment-summary-row payment-summary-row--amount">
          <span>应付金额</span>
          <strong>{{ formatAmount(paymentResult?.totalAmount) }}<small>金额</small></strong>
        </div>
        <div class="payment-summary-row">
          <span>订单号</span>
          <span>{{ paymentResult?.orderId || '-' }}</span>
        </div>
        <div class="payment-summary-row">
          <span>会员套餐</span>
          <span>{{ agentPackage?.packageName || '-' }}</span>
        </div>
        <div class="payment-summary-row">
          <span>支付方式</span>
          <span :style="{ color: payMeta.color }">{{ payMeta.name }}</span>
        </div>
        <div class="payment-summary-row">
          <span>说明</span>
          <span>订单已提交，请尽快完成支付</span>
        </div>
      </div>

      <div class="payment-actions">
        <van-button
            block
            round
            class="payment-cancel-btn"
            @click="navigateTo('/user/orders')"
        >
          付款完成
        </van-button>
        <a
            class="payment-pay-link"
            :href="paymentResult.paymentUrl"
            target="_blank"
            rel="noopener"
        >
          {{ paymentResult.paymentType === 'alipay' ? '拉起支付宝APP支付' : '立即前往支付' }}
        </a>
      </div>
    </div>
  </van-popup>
</template>

<style scoped lang="less">
.payment-sheet {
  position: relative;
  box-sizing: border-box;
  max-height: 88vh;
  padding: 0 16px 18px;
  overflow-y: auto;
  background: var(--bomaos-background-color);
  color: var(--bomaos-text-color);
}

.payment-sheet__handle {
  width: 36px;
  height: 4px;
  margin: 9px auto 0;
  border-radius: 999px;
  background: var(--bomaos-gray-5);
}

.payment-sheet__close {
  position: absolute;
  top: 12px;
  right: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: var(--bomaos-gray-1);
  color: var(--bomaos-text-color-2);
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
}

.payment-sheet__head {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-top: 14px;
  padding-right: 32px;
}

.payment-sheet__icon {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: 42px;
  height: 42px;
  border-radius: 13px;
  background: var(--bomaos-color-1);
  color: var(--bomaos-color-primary);
}

.payment-sheet__heading {
  min-width: 0;

  h3 {
    margin: 0;
    color: var(--bomaos-text-color);
    font-size: 17px;
    font-weight: 700;
    line-height: 1.4;
  }

  p {
    margin: 3px 0 0;
    color: var(--bomaos-text-color-2);
    font-size: 12px;
    line-height: 1.5;
  }
}

.payment-qr-card {
  display: flex;
  align-items: center;
  gap: 14px;
  margin-top: 14px;
  padding: 14px;
  border: var(--bomaos-border-color);
  border-radius: 16px;
  background: var(--bomaos-gray-1);
}

.payment-qr-code {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  padding: 8px;
  border-radius: 12px;
  background: #fff;
}

.payment-qr-info {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.payment-qr-label {
  color: var(--bomaos-text-color-2);
  font-size: 12px;
  line-height: 1.4;
}

.payment-qr-amount {
  color: var(--bomaos-color-primary);
  font-size: 22px;
  font-variant-numeric: tabular-nums;
  font-weight: 700;
  line-height: 1.2;

  small {
    margin-left: 3px;
    color: var(--bomaos-text-color-2);
    font-size: 11px;
    font-weight: 500;
  }
}

.payment-qr-info p {
  margin: 0;
  color: var(--bomaos-text-color-2);
  font-size: 12px;
  line-height: 1.55;
}

.payment-summary-card {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-top: 14px;
  padding: 14px;
  border: var(--bomaos-border-color);
  border-radius: 16px;
  background: var(--bomaos-gray-1);
}

.payment-summary-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 14px;
  color: var(--bomaos-text-color-2);
  font-size: 12px;
  line-height: 1.5;

  > span:first-child {
    flex-shrink: 0;
  }

  > span:last-child,
  > strong {
    min-width: 0;
    color: var(--bomaos-text-color);
    font-weight: 500;
    text-align: right;
    overflow-wrap: anywhere;
  }
}

.payment-summary-row--amount {
  padding-bottom: 10px;
  border-bottom: var(--bomaos-border-color);

  strong {
    color: var(--bomaos-color-primary);
    font-size: 21px;
    font-variant-numeric: tabular-nums;
    font-weight: 700;
    line-height: 1.1;

    small {
      margin-left: 3px;
      color: var(--bomaos-text-color-2);
      font-size: 11px;
      font-weight: 500;
    }
  }
}

.payment-actions {
  display: flex;
  gap: 10px;
  margin-top: 16px;
}

.payment-cancel-btn {
  flex: 1;
  height: 44px;
  border: var(--bomaos-border-color);
  border-radius: 12px;
  background: var(--bomaos-gray-1);
  color: var(--bomaos-text-color);
  font-family: inherit;
  font-size: 14px;
  font-weight: 500;
}

.payment-pay-link {
  display: inline-flex;
  flex: 1.4;
  align-items: center;
  justify-content: center;
  height: 44px;
  padding: 0 12px;
  border-radius: 12px;
  background: linear-gradient(135deg, var(--bg-gradient-from) 0%, var(--bg-gradient-to) 100%);
  box-shadow: 0 8px 18px -10px color-mix(in srgb, var(--bg-gradient-from) 75%, transparent);
  color: #fff;
  font-size: 14px;
  font-weight: 600;
  text-align: center;
  text-decoration: none;
  -webkit-tap-highlight-color: transparent;

  &:active {
    opacity: 0.92;
  }
}
</style>
