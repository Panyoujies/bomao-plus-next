<script setup lang="ts">
import {formatAmount} from "~/utils/common-util";
import {useMemberStore} from "~/store/useMemberStore";
import {useSettingStore} from "~/store/useSettingStore";
import type {StoreSetting} from "~/api/settings/store-setting/model";
import type {PaymentResult} from "~/api/income/orders/model";
import {useFeatureSettings} from "~/composables/useFeatureSettings";

const setting = useSettingStore().setting as StoreSetting;
const { features } = useFeatureSettings();

const { info } = storeToRefs(useMemberStore());
/* 数据列表 star */
const active = ref(0);
const walletTabsRef = ref<HTMLElement | null>(null);
const walletTabsIndicatorRef = ref<HTMLElement | null>(null);
const { ready: walletTabsIndicatorReady } = useJellyIndicator(
    walletTabsRef,
    walletTabsIndicatorRef,
    active,
    {
      buttonSelector: '.wallet-tab-btn',
      getRect: (button, container) => {
        const containerRect = container.getBoundingClientRect();
        const buttonRect = button.getBoundingClientRect();
        const width = 20;
        return {
          left: buttonRect.left - containerRect.left + buttonRect.width / 2 - width / 2,
          top: buttonRect.bottom - containerRect.top - 8,
          width,
          height: 3
        };
      }
    }
);

/* 金额充值 */
const showRecharge = ref<boolean>(false);
const onRecharge = () => {
  showRecharge.value = true;
}

/* 卡密兑换 */
const showExchange = ref<boolean>(false);
const onExchange = () => {
  showExchange.value = true;
}

/**
 * 打开扫码支付
 */
const paymentResult = ref<PaymentResult | null>(null)
const showPaymentResult = ref<boolean>(false)

const openQrcodePayment = (value: PaymentResult) => {
  paymentResult.value = value
  showPaymentResult.value = true;
}
</script>

<template>
  <div>
    <div class="bomao-cost">
      <div class="balance">
        <svg class="balance__watermark" viewBox="0 0 120 120" fill="none" aria-hidden="true">
          <circle cx="60" cy="60" r="52" stroke="currentColor" stroke-width="8"/>
          <path d="M60 26 88 52 60 94 32 52 60 26Z" fill="currentColor"/>
          <path d="M32 52h56M60 26v68" stroke="currentColor" stroke-width="4" opacity=".7"/>
        </svg>

        <div class="balance__head">
          <span class="balance__label">
            <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor"
                 stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <rect x="3" y="6" width="18" height="13" rx="2.5"/>
              <path d="M3 10h18"/>
              <circle cx="16.5" cy="14.5" r="1" fill="currentColor" stroke="none"/>
            </svg>
            我的砖石
          </span>
        </div>

        <div class="balance__amount">
          <span class="balance__value">{{ formatAmount(info?.balance) }}</span>
          <span class="balance__unit">砖石</span>
        </div>

        <div class="balance__actions">
          <button type="button" class="wallet-action wallet-action--primary" @click="onRecharge">
            <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor"
                 stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <circle cx="12" cy="12" r="9"/>
              <path d="M12 8v8M8 12h8"/>
            </svg>
            充值砖石
          </button>
          <button v-if="features.cardExchange" type="button" class="wallet-action wallet-action--ghost" @click="onExchange">
            <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor"
                 stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <rect x="3" y="6" width="18" height="12" rx="2.5"/>
              <path d="M7 10h4M7 14h7"/>
            </svg>
            卡密兑换
          </button>
        </div>
      </div>

      <div v-if="setting.rechargeNotice" class="wallet-notice">
        <div class="wallet-notice__title">
          <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor"
               stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <circle cx="12" cy="12" r="9"/>
            <path d="M12 11v5M12 8h.01"/>
          </svg>
          <span>充值须知</span>
        </div>
        <div class="wallet-notice__content">
          <common-view-md :content="setting.rechargeNotice as string" />
        </div>
      </div>
    </div>
    <div class="wallet-tabs">
      <div class="wallet-tabs__nav-wrap">
        <div
            ref="walletTabsRef"
            class="wallet-tabs__nav"
            :class="{ 'is-jelly-ready': walletTabsIndicatorReady }"
            role="tablist"
            aria-label="钱包记录"
        >
          <span ref="walletTabsIndicatorRef" class="wallet-tabs__indicator" aria-hidden="true"/>
          <button
              type="button"
              role="tab"
              class="wallet-tab-btn"
              :class="{ active: active === 0 }"
              :aria-selected="active === 0"
              @click="active = 0"
          >
            消费记录
          </button>
          <button
              type="button"
              role="tab"
              class="wallet-tab-btn"
              :class="{ active: active === 1 }"
              :aria-selected="active === 1"
              @click="active = 1"
          >
            余额记录
          </button>
        </div>
      </div>
      <div
          v-show="active === 0"
          class="wallet-tabs__panel"
          :class="{ 'bomaos-tab-panel': active === 0 }"
      >
        <mobile-user-wallet-recharge-expenses />
      </div>
      <div
          v-show="active === 1"
          class="wallet-tabs__panel"
          :class="{ 'bomaos-tab-panel': active === 1 }"
      >
        <mobile-user-wallet-recharge-record />
      </div>
    </div>
    <mobile-user-wallet-recharge-card-exchange v-if="features.cardExchange" v-model:visible="showExchange" />
    <mobile-user-wallet-recharge-submit v-model:visible="showRecharge"  @done="openQrcodePayment"/>
    <mobile-user-wallet-recharge-submit-components-payment-confirm v-model:visible="showPaymentResult" :payment-result="paymentResult" />
  </div>
</template>

<style scoped lang="less">
.bomao-cost {
  padding: 14px 15px 12px;
  background-color: var(--bomaos-background-color);
}

.balance {
  position: relative;
  overflow: hidden;
  padding: 18px 16px 16px;
  border-radius: 18px;
  background: linear-gradient(135deg, var(--bg-gradient-from) 0%, var(--bg-gradient-to) 100%);
  box-shadow: 0 10px 24px -12px color-mix(in srgb, var(--bg-gradient-from) 72%, transparent);
  color: #fff;

  &::before,
  &::after {
    content: "";
    position: absolute;
    border-radius: 50%;
    pointer-events: none;
  }

  &::before {
    top: -72px;
    right: -50px;
    width: 172px;
    height: 172px;
    background: rgba(255, 255, 255, 0.09);
  }

  &::after {
    left: -44px;
    bottom: -76px;
    width: 144px;
    height: 144px;
    background: rgba(255, 255, 255, 0.06);
  }
}

.balance__watermark {
  position: absolute;
  top: 4px;
  right: -6px;
  width: 128px;
  height: 128px;
  color: #fff;
  opacity: 0.13;
  pointer-events: none;
  transform: rotate(-10deg);
}

.balance__head {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.balance__label {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 10px;
  border: 1px solid rgba(255, 255, 255, 0.18);
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.14);
  color: rgba(255, 255, 255, 0.94);
  font-size: 12px;
  font-weight: 500;
  line-height: 1.4;
  backdrop-filter: blur(4px);
}

.balance__amount {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 14px;
  line-height: 1;
}

.balance__value {
  color: #fff;
  font-size: clamp(34px, 10vw, 42px);
  font-variant-numeric: tabular-nums;
  font-weight: 700;
  letter-spacing: -0.5px;
}

.balance__unit {
  color: rgba(255, 255, 255, 0.78);
  font-size: 14px;
  font-weight: 500;
}

.balance__actions {
  position: relative;
  z-index: 1;
  display: flex;
  gap: 10px;
  margin-top: 17px;
}

.wallet-action {
  display: inline-flex;
  flex: 1;
  align-items: center;
  justify-content: center;
  gap: 6px;
  height: 42px;
  padding: 0 10px;
  border: 1px solid transparent;
  border-radius: 12px;
  font-family: inherit;
  font-size: 14px;
  font-weight: 600;
  line-height: 1;
  cursor: pointer;
  transition: transform 0.15s ease, opacity 0.15s ease, background-color 0.15s ease;
  -webkit-tap-highlight-color: transparent;

  &:active {
    opacity: 0.88;
    transform: scale(0.98);
  }

  svg {
    flex-shrink: 0;
  }
}

.wallet-action--primary {
  background: #fff;
  color: var(--bg-gradient-from);
  box-shadow: 0 6px 14px rgba(0, 0, 0, 0.12);
}

.wallet-action--ghost {
  border-color: rgba(255, 255, 255, 0.28);
  background: rgba(255, 255, 255, 0.14);
  color: #fff;
  backdrop-filter: blur(6px);
}

.wallet-notice {
  margin-top: 12px;
  padding: 12px 14px;
  border: var(--bomaos-border-color);
  border-radius: 14px;
  background-color: var(--bomaos-color-2);
}

.wallet-notice__title {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 8px;
  color: var(--bomaos-text-color);
  font-size: 13px;
  font-weight: 600;
  line-height: 1.4;

  svg {
    flex-shrink: 0;
    color: var(--bomaos-color-primary);
  }
}

.wallet-notice__content {
  color: var(--bomaos-text-color-2);
  font-size: 12px;
  line-height: 1.7;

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

  :deep(.markdown-body p) {
    margin: 0 0 6px;

    &:last-child {
      margin-bottom: 0;
    }
  }
}

.wallet-tabs__nav-wrap {
  position: sticky;
  top: 0;
  z-index: 20;
  border-bottom: var(--bomaos-border-color);
  background: var(--bomaos-background-color);
}

.wallet-tabs__nav {
  position: relative;
  isolation: isolate;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 28px;
  height: 44px;
}

.wallet-tabs__indicator {
  position: absolute;
  top: 0;
  left: 0;
  z-index: 0;
  border-radius: 999px;
  background: var(--bomaos-color-primary);
  opacity: 0;
  pointer-events: none;
  will-change: transform;
}

.wallet-tabs__nav.is-jelly-ready .wallet-tabs__indicator {
  opacity: 1;
}

.wallet-tab-btn {
  position: relative;
  z-index: 1;
  height: 100%;
  padding: 0 4px;
  border: 0;
  background: transparent;
  color: var(--bomaos-gray-7);
  font-family: inherit;
  font-size: 15px;
  font-weight: 500;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
  transition: color 0.2s ease;

  &::after {
    content: "";
    position: absolute;
    left: 50%;
    bottom: 5px;
    width: 20px;
    height: 3px;
    border-radius: 3px;
    background: var(--bomaos-color-primary);
    opacity: 0;
    transform: translateX(-50%) scaleX(0.4);
    transition: opacity 0.2s ease, transform 0.24s cubic-bezier(0.22, 0.61, 0.36, 1);
  }

  &.active {
    color: var(--bomaos-color-primary);
    font-weight: 600;

    &::after {
      opacity: 1;
      transform: translateX(-50%) scaleX(1);
    }
  }
}

.wallet-tabs__nav.is-jelly-ready .wallet-tab-btn.active::after {
  opacity: 0;
}
</style>
