<script setup lang="ts">
import {formatAmount} from "~/utils/common-util";
import {useMemberStore} from "~/store/useMemberStore";
import {useSettingStore} from "~/store/useSettingStore";
import type {StoreSetting} from "~/api/settings/store-setting/model";
import type {PaymentResult} from "~/api/income/orders/model";
import {useFeatureSettings} from "~/composables/useFeatureSettings";

const setting = useSettingStore().setting as StoreSetting;
const { features } = useFeatureSettings();

const memberStore = useMemberStore();
memberStore.fetchMemberInfo();

const { info } = storeToRefs(useMemberStore());

/* 记录标签：0 消费记录，1 充值记录 */
const active = ref(0);
const walletTabsRef = ref<HTMLElement | null>(null);
const walletTabsIndicatorRef = ref<HTMLElement | null>(null);
const { ready: walletTabsIndicatorReady } = useJellyIndicator(
    walletTabsRef,
    walletTabsIndicatorRef,
    active,
    { buttonSelector: '.wallet-tab-btn' }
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

useHead({
  title: '我的钱包 - ' + setting.websiteName,
  meta: [
    { name: 'Keywords', content: setting.keywords },
    { name: 'description', content: setting.description },
  ],
})
</script>

<template>
  <div class="desktop-wallet">
    <section class="wallet-hero">
      <svg class="wallet-hero__watermark" viewBox="0 0 120 120" fill="none" aria-hidden="true">
        <circle cx="60" cy="60" r="52" stroke="currentColor" stroke-width="8"/>
        <path d="M60 26 88 52 60 94 32 52 60 26Z" fill="currentColor"/>
        <path d="M32 52h56M60 26v68" stroke="currentColor" stroke-width="4" opacity=".7"/>
      </svg>

      <div class="wallet-hero__top">
        <span class="wallet-hero__eyebrow">
          <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor"
               stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <rect x="3" y="6" width="18" height="13" rx="2.5"/>
            <path d="M3 10h18"/>
            <circle cx="16.5" cy="14.5" r="1" fill="currentColor" stroke="none"/>
          </svg>
          我的金额
        </span>
        <span class="wallet-hero__badge">钱包账户</span>
      </div>

      <div class="wallet-hero__main">
        <div class="wallet-hero__balance">
          <div class="wallet-hero__amount">
            <span class="wallet-hero__value">{{ formatAmount(info?.balance) }}</span>
            <span class="wallet-hero__unit">金额</span>
          </div>
        </div>
        <div class="wallet-hero__stats">
          <div v-if="features.inviteRebate" class="wallet-hero-stat">
            <span>积分</span>
            <strong>{{ formatAmount(info?.rebateAmount) }}</strong>
          </div>
          <div class="wallet-hero-stat">
            <span>已消费</span>
            <strong>{{ formatAmount(info?.totalOrdersAmount) }}</strong>
          </div>
        </div>
      </div>

      <div class="wallet-hero__actions">
        <button type="button" class="wallet-action wallet-action--primary" @click="onRecharge">
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor"
               stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <circle cx="12" cy="12" r="9"/>
            <path d="M12 8v8M8 12h8"/>
          </svg>
          余额充值
        </button>
        <button v-if="features.cardExchange" type="button" class="wallet-action wallet-action--ghost" @click="onExchange">
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor"
               stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <rect x="3" y="6" width="18" height="12" rx="2.5"/>
            <path d="M7 10h4M7 14h7"/>
          </svg>
          卡密兑换
        </button>
      </div>
    </section>

    <section v-if="setting.rechargeNotice" class="wallet-notice-card">
      <div class="wallet-notice-card__head">
        <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor"
             stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <circle cx="12" cy="12" r="9"/>
          <path d="M12 11v5M12 8h.01"/>
        </svg>
        <span>充值须知</span>
      </div>
      <div class="wallet-notice-card__body">
        <common-view-md :content="setting.rechargeNotice as string" />
      </div>
    </section>

    <section class="wallet-records-card">
      <div
          ref="walletTabsRef"
          class="wallet-tabs"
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
          充值记录
        </button>
      </div>
      <div class="wallet-records-card__body">
        <div
            v-show="active === 0"
            :class="{ 'bomaos-tab-panel': active === 0 }"
        >
          <desktop-user-wallet-recharge-expenses />
        </div>
        <div
            v-show="active === 1"
            :class="{ 'bomaos-tab-panel': active === 1 }"
        >
          <desktop-user-wallet-recharge-record />
        </div>
      </div>
    </section>

    <desktop-user-wallet-recharge-card-exchange v-if="features.cardExchange" v-model:visible="showExchange" />
    <desktop-user-wallet-recharge-submit v-model:visible="showRecharge" @done="openQrcodePayment"/>
    <desktop-user-wallet-recharge-submit-components-payment-confirm v-model:visible="showPaymentResult" :payment-result="paymentResult" />
  </div>
</template>

<style scoped lang="less">
.desktop-wallet {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.wallet-hero {
  position: relative;
  overflow: hidden;
  box-sizing: border-box;
  padding: 18px 20px 17px;
  border-radius: 18px;
  background: linear-gradient(135deg, var(--bg-gradient-from) 0%, var(--bg-gradient-to) 100%);
  box-shadow: 0 12px 28px -16px color-mix(in srgb, var(--bg-gradient-from) 75%, transparent);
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
    left: -46px;
    bottom: -82px;
    width: 156px;
    height: 156px;
    background: rgba(255, 255, 255, 0.06);
  }
}

.wallet-hero__watermark {
  position: absolute;
  top: 2px;
  right: -4px;
  width: 124px;
  height: 124px;
  color: #fff;
  opacity: 0.13;
  pointer-events: none;
  transform: rotate(-10deg);
}

.wallet-hero__top {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.wallet-hero__eyebrow {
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

.wallet-hero__badge {
  padding: 3px 9px;
  border-radius: 999px;
  background: rgba(0, 0, 0, 0.16);
  color: rgba(255, 255, 255, 0.9);
  font-size: 11px;
}

.wallet-hero__main {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 18px;
  margin-top: 12px;
}

.wallet-hero__amount {
  display: flex;
  align-items: baseline;
  gap: 6px;
  line-height: 1;
}

.wallet-hero__value {
  color: #fff;
  font-size: 38px;
  font-variant-numeric: tabular-nums;
  font-weight: 700;
  letter-spacing: -0.5px;
}

.wallet-hero__unit {
  color: rgba(255, 255, 255, 0.78);
  font-size: 14px;
  font-weight: 500;
}

.wallet-hero__stats {
  display: flex;
  align-items: stretch;
  gap: 8px;
}

.wallet-hero-stat {
  min-width: 96px;
  padding: 8px 12px;
  border: 1px solid rgba(255, 255, 255, 0.16);
  border-radius: 12px;
  background: rgba(255, 255, 255, 0.13);
  text-align: right;

  span {
    display: block;
    color: rgba(255, 255, 255, 0.78);
    font-size: 10px;
    line-height: 1.4;
  }

  strong {
    display: block;
    margin-top: 2px;
    overflow: hidden;
    color: #fff;
    font-size: 16px;
    font-variant-numeric: tabular-nums;
    font-weight: 700;
    line-height: 1.3;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}

.wallet-hero__actions {
  position: relative;
  z-index: 1;
  display: flex;
  gap: 10px;
  margin-top: 16px;
}

.wallet-action {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  height: 38px;
  padding: 0 16px;
  border: 1px solid transparent;
  border-radius: 11px;
  font-family: inherit;
  font-size: 13px;
  font-weight: 600;
  line-height: 1;
  cursor: pointer;
  transition: transform 0.15s ease, opacity 0.15s ease;

  &:active {
    opacity: 0.88;
    transform: scale(0.98);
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

.wallet-notice-card {
  padding: 13px 15px;
  border: var(--bomaos-border-color);
  border-radius: 16px;
  background: var(--bomaos-background-color);
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.03);
}

.wallet-notice-card__head {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 8px;
  color: var(--bomaos-text-color);
  font-size: 13px;
  font-weight: 600;

  svg {
    color: var(--bomaos-color-primary);
  }
}

.wallet-notice-card__body {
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
}

.wallet-records-card {
  overflow: hidden;
  border: var(--bomaos-border-color);
  border-radius: 16px;
  background: var(--bomaos-background-color);
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.03);
}

.wallet-tabs {
  position: relative;
  isolation: isolate;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  margin: 12px 14px 0;
  padding: 3px;
  border-radius: 999px;
  background: var(--bomaos-gray-2);
}

.wallet-tabs__indicator {
  position: absolute;
  top: 0;
  left: 0;
  z-index: 0;
  border-radius: 999px;
  background: var(--bomaos-color-primary);
  box-shadow: 0 2px 8px color-mix(in srgb, var(--bomaos-color-primary) 30%, transparent);
  opacity: 0;
  pointer-events: none;
  will-change: transform;
}

.wallet-tabs.is-jelly-ready .wallet-tabs__indicator {
  opacity: 1;
}

.wallet-tab-btn {
  position: relative;
  z-index: 1;
  height: 32px;
  padding: 0 16px;
  border: 0;
  border-radius: 999px;
  background: transparent;
  color: var(--bomaos-text-color-2);
  font-family: inherit;
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  transition: background-color 0.2s ease, color 0.2s ease, box-shadow 0.2s ease;

  &.active {
    background: var(--bomaos-color-primary);
    color: #fff;
    box-shadow: 0 2px 8px color-mix(in srgb, var(--bomaos-color-primary) 30%, transparent);
  }
}

.wallet-tabs.is-jelly-ready .wallet-tab-btn.active {
  background: transparent;
  box-shadow: none;
}

.wallet-records-card__body {
  padding: 12px 14px 16px;
}
</style>