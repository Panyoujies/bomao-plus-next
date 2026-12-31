<script setup lang="ts">
import type {PaymentResult} from "~/api/income/orders/model";
import {useMemberStore} from "~/store/useMemberStore";
import {formatAmount, getNameAndColor, getPaymentName} from "~/utils/common-util";
import {checkRecharge} from "~/api/income/recharge-record";
import {showNotify} from "vant";

const memberStore = useMemberStore();

const props = defineProps<{
  // 弹窗是否打开
  visible: boolean;
  paymentResult: PaymentResult | null;
}>();

const emit = defineEmits<{
  (e: 'done'): void;
  (e: 'update:visible', visible: boolean): void;
}>();

const isAlipay = computed(() => props.paymentResult?.paymentType === 'alipay');
const methodInfo = computed(() => {
  const meta = getNameAndColor(props.paymentResult?.paymentType as string);
  return {
    name: getPaymentName(props.paymentResult?.paymentType, props.paymentResult?.paymentName, '-'),
    color: meta?.color || '',
    icon: meta?.icon || ''
  };
});
const totalAmountText = computed(() =>
    formatAmount(props.paymentResult?.totalAmount as any)
);

/* 更新visible */
const updateVisible = (value: boolean) => {
  emit('update:visible', value);
};

/* 关闭按钮 */
const beforeClose = () => {
  updateVisible(false);
};

const paymentFinish = (value: boolean) => {
  memberStore.fetchMemberInfo().finally(() => {
    emit('update:visible', value);
  });
};

const intervalId = ref<number | null>(null);

const checkOrderPeriodically = async (rechargeRecordId: number) => {
  checkRecharge(rechargeRecordId).then((d) => {
    stopChecking();
    memberStore.fetchMemberInfo().finally(() => {
      showNotify({type: 'success', message: d || '充值成功'});
      updateVisible(false);
    });
  }).catch(() => {
    // 尚未支付完成，继续轮询
  });
};

const startChecking = () => {
  const orderId = props.paymentResult?.orderId;
  if (
      intervalId.value === null &&
      props.paymentResult?.paymentType === 'alipay' &&
      orderId !== undefined &&
      orderId !== null
  ) {
    intervalId.value = window.setInterval(() => {
      checkOrderPeriodically(Number(orderId));
    }, 1000);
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
      :show="visible"
      position="bottom"
      round
      safe-area-inset-bottom
      :close-on-click-overlay="false"
      :before-close="beforeClose"
      class="confirm-popup"
  >
    <div class="confirm-sheet">
      <div class="confirm-sheet__handle" aria-hidden="true"></div>
      <button
          type="button"
          class="confirm-close"
          aria-label="关闭"
          @click="beforeClose"
      >
        <van-icon name="cross"/>
      </button>

      <div class="confirm-header">
        <div class="confirm-header__icon" aria-hidden="true">
          <svg v-if="isAlipay" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor"
               stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
            <rect x="3" y="3" width="7" height="7" rx="1.5"/>
            <rect x="14" y="3" width="7" height="7" rx="1.5"/>
            <rect x="3" y="14" width="7" height="7" rx="1.5"/>
            <path d="M14 14h3v3h-3zM20 20h.01M14 20h.01M20 14h.01"/>
          </svg>
          <svg v-else viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor"
               stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
            <rect x="3" y="6" width="18" height="13" rx="2.5"/>
            <path d="M3 10h18"/>
            <path d="M16 14.5h2"/>
          </svg>
        </div>
        <div class="confirm-header__text">
          <h3 class="confirm-header__title">{{ isAlipay ? '扫码支付' : '确认支付' }}</h3>
          <p class="confirm-header__desc">
            {{ isAlipay ? '请使用支付宝扫描二维码完成支付' : '订单已创建，请前往支付页面完成支付' }}
          </p>
        </div>
      </div>

      <div class="confirm-body">
        <div v-if="isAlipay && paymentResult?.paymentUrl" class="qr-card">
          <div class="qr-card__code">
            <a-qrcode
                :size="148"
                :icon-size="148 / 6"
                error-level="H"
                :value="paymentResult?.paymentUrl || ''"
                :icon="methodInfo?.icon"
                color="#111111"
                bg-color="#ffffff"
            />
          </div>
          <div class="qr-card__method">
            <img v-if="methodInfo?.icon" :src="methodInfo.icon" alt=""/>
            {{ methodInfo?.name || '支付宝' }} 扫码支付
          </div>
          <div class="qr-card__amount">
            {{ totalAmountText }} <small>金额</small>
          </div>
        </div>

        <div v-else class="confirm-amount-card">
          <span class="confirm-amount-card__label">充值金额</span>
          <div class="confirm-amount-card__value">
            {{ totalAmountText }} <small>金额</small>
          </div>
          <div v-if="methodInfo?.name" class="confirm-amount-card__method">
            <img v-if="methodInfo?.icon" :src="methodInfo.icon" alt=""/>
            {{ methodInfo.name }}
          </div>
        </div>

        <div class="confirm-info">
          <div class="confirm-info__row">
            <span class="label">订单号</span>
            <span class="value confirm-info__order-no">{{ paymentResult?.orderId }}</span>
          </div>
          <div class="confirm-info__row">
            <span class="label">充值方式</span>
            <span class="value confirm-info__method">
              <img v-if="methodInfo?.icon" :src="methodInfo.icon" alt=""/>
              {{ methodInfo?.name || '-' }}
            </span>
          </div>
          <div class="confirm-info__row">
            <span class="label">支付说明</span>
            <span class="value">订单已提交，请尽快完成支付</span>
          </div>
        </div>

        <div class="confirm-tip">
          <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor"
               stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <circle cx="12" cy="12" r="9"/>
            <path d="M12 11v5M12 8h.01"/>
          </svg>
          <span>支付完成后系统将自动为您到账，如未到账请点击“付款完成”刷新状态</span>
        </div>

        <div class="confirm-actions">
          <a
              class="confirm-primary-btn"
              :href="paymentResult?.paymentUrl"
              target="_blank"
              rel="noopener noreferrer"
          >
            <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor"
                 stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M14 5h5v5M10 14 19 5"/>
              <path d="M19 14v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h4"/>
            </svg>
            {{ isAlipay ? '拉起支付宝 APP 支付' : '立即前往支付' }}
          </a>
          <button
              type="button"
              class="confirm-done-btn"
              @click="paymentFinish(false)"
          >
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor"
                 stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="m5 12 4.5 4.5L19 7"/>
            </svg>
            付款完成
          </button>
        </div>
      </div>
    </div>
  </van-popup>
</template>

<style lang="less" scoped>
.confirm-sheet {
  position: relative;
  max-height: 88vh;
  overflow-y: auto;
  background: var(--bomaos-background-color);
  color: var(--bomaos-text-color);
  -webkit-overflow-scrolling: touch;
}

.confirm-sheet__handle {
  width: 36px;
  height: 4px;
  margin: 9px auto 0;
  border-radius: 999px;
  background: var(--bomaos-gray-5);
}

.confirm-close {
  position: absolute;
  top: 12px;
  right: 12px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: var(--bomaos-gray-2);
  color: var(--bomaos-text-color-2);
  font-size: 15px;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;

  &:active {
    background: var(--bomaos-gray-3);
  }
}

.confirm-header {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 18px 0;
  padding-right: 52px;
}

.confirm-header__icon {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  border-radius: 14px;
  background: linear-gradient(135deg, var(--bg-gradient-from) 0%, var(--bg-gradient-to) 100%);
  color: #fff;
  box-shadow: 0 6px 14px -4px color-mix(in srgb, var(--bg-gradient-from) 45%, transparent);
}

.confirm-header__title {
  margin: 0;
  color: var(--bomaos-text-color);
  font-size: 18px;
  font-weight: 700;
  line-height: 1.3;
}

.confirm-header__desc {
  margin: 4px 0 0;
  color: var(--bomaos-text-color-3);
  font-size: 12px;
  line-height: 1.4;
}

.confirm-body {
  padding: 16px 18px 18px;
}

.qr-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 16px 14px;
  border: var(--bomaos-border-color);
  border-radius: 16px;
  background: var(--bomaos-background-color);
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.03);
}

.qr-card__code {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 9px;
  border-radius: 14px;
  background: #fff;
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.06);
}

.qr-card__method {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  margin-top: 12px;
  color: var(--bomaos-text-color-2);
  font-size: 12px;
  line-height: 1.4;

  img {
    width: 16px;
    height: 16px;
    object-fit: contain;
  }
}

.qr-card__amount {
  margin-top: 7px;
  color: var(--bomaos-color-primary);
  font-size: 26px;
  font-variant-numeric: tabular-nums;
  font-weight: 700;
  line-height: 1.2;

  small {
    font-size: 13px;
    font-weight: 500;
    opacity: 0.85;
  }
}

.confirm-amount-card {
  position: relative;
  overflow: hidden;
  padding: 16px;
  border-radius: 16px;
  background: linear-gradient(135deg, var(--bg-gradient-from) 0%, var(--bg-gradient-to) 100%);
  color: #fff;
  box-shadow: 0 8px 20px -12px color-mix(in srgb, var(--bg-gradient-from) 72%, transparent);

  &::after {
    content: "";
    position: absolute;
    top: -46px;
    right: -34px;
    width: 120px;
    height: 120px;
    border-radius: 50%;
    background: rgba(255, 255, 255, 0.1);
    pointer-events: none;
  }
}

.confirm-amount-card__label {
  display: inline-flex;
  padding: 3px 9px;
  border: 1px solid rgba(255, 255, 255, 0.2);
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.14);
  color: rgba(255, 255, 255, 0.92);
  font-size: 11px;
  line-height: 1.4;
}

.confirm-amount-card__value {
  position: relative;
  z-index: 1;
  margin-top: 9px;
  font-size: 30px;
  font-variant-numeric: tabular-nums;
  font-weight: 700;
  line-height: 1.15;

  small {
    font-size: 13px;
    font-weight: 500;
    opacity: 0.82;
  }
}

.confirm-amount-card__method {
  position: relative;
  z-index: 1;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  margin-top: 8px;
  color: rgba(255, 255, 255, 0.85);
  font-size: 12px;

  img {
    width: 15px;
    height: 15px;
    object-fit: contain;
  }
}

.confirm-info {
  margin-top: 12px;
  padding: 4px 14px;
  border: var(--bomaos-border-color);
  border-radius: 14px;
  background: var(--bomaos-gray-1);
}

.confirm-info__row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 14px;
  padding: 10px 0;
  border-bottom: 1px solid var(--bomaos-gray-4);
  font-size: 13px;
  line-height: 1.5;

  &:last-child {
    border-bottom: none;
  }

  .label {
    flex: none;
    color: var(--bomaos-text-color-3);
    font-size: 12px;
  }

  .value {
    min-width: 0;
    color: var(--bomaos-text-color);
    font-weight: 500;
    text-align: right;
    overflow-wrap: anywhere;
  }
}

.confirm-info__order-no {
  font-variant-numeric: tabular-nums;
}

.confirm-info__method {
  display: inline-flex;
  align-items: center;
  gap: 4px;

  img {
    width: 15px;
    height: 15px;
    object-fit: contain;
  }
}

.confirm-tip {
  display: flex;
  align-items: flex-start;
  justify-content: center;
  gap: 5px;
  margin: 12px 4px 0;
  color: var(--bomaos-text-color-3);
  font-size: 11px;
  line-height: 1.55;

  svg {
    flex: none;
    margin-top: 2px;
    color: var(--bomaos-color-primary);
  }
}

.confirm-actions {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-top: 14px;
}

.confirm-primary-btn,
.confirm-done-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  box-sizing: border-box;
  width: 100%;
  height: 46px;
  padding: 0 16px;
  border-radius: 14px;
  font-family: inherit;
  font-size: 14px;
  font-weight: 600;
  line-height: 1;
  text-decoration: none;
  cursor: pointer;
  transition: opacity 0.15s ease, transform 0.15s ease;
  -webkit-tap-highlight-color: transparent;

  &:active {
    opacity: 0.86;
    transform: scale(0.99);
  }
}

.confirm-primary-btn {
  border: 0;
  background: linear-gradient(135deg, var(--bg-gradient-from) 0%, var(--bg-gradient-to) 100%);
  color: #fff;
  box-shadow: 0 6px 14px -6px color-mix(in srgb, var(--bg-gradient-from) 65%, transparent);
}

.confirm-done-btn {
  border: var(--bomaos-border-color);
  background: var(--bomaos-background-color);
  color: var(--bomaos-text-color);
  font-weight: 500;
}
</style>
