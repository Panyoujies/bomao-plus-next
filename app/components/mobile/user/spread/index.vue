<script setup lang="ts">
import { formatAmount } from '~/utils/common-util';
import { useMemberStore } from '~/store/useMemberStore';
import { useSettingStore } from '~/store/useSettingStore';
import type { StoreSetting } from '~/api/settings/store-setting/model';

const setting = useSettingStore().setting || ({} as StoreSetting);

const memberStore = useMemberStore();
memberStore.fetchMemberInfo();
const { info } = storeToRefs(memberStore);
const requestURL = useRequestURL();
const active = ref(0);
const spreadTabs = ['邀请用户', '返利订单', '积分划转/提现'];
const spreadTabsRef = ref<HTMLElement | null>(null);
const spreadTabsIndicatorRef = ref<HTMLElement | null>(null);
const { ready: spreadTabsIndicatorReady } = useJellyIndicator(
    spreadTabsRef,
    spreadTabsIndicatorRef,
    active,
    { buttonSelector: '.spread-tab-btn' }
);
const recordKey = ref(0);
const refreshRecords = () => {
  recordKey.value += 1;
  memberStore.fetchMemberInfo();
};
const inviteUrl = computed(() => {
  const sid = info.value?.sid;
  if (!sid) return '';
  const url = new URL(requestURL.origin);
  url.searchParams.set('sid', sid);
  return url.toString();
});

const rebateAnnouncement = computed(() =>
  String(setting.rebateAnnouncement || '').trim()
);

const onCopySidUrl = (value: string) => {
  if (!value) {
    showNotify({ type: 'warning', message: '推广链接尚未加载完成' });
    return;
  }
  if (!navigator.clipboard) {
    showNotify({ type: 'warning', message: '当前浏览器不支持复制，请手动复制' });
    return;
  }
  navigator.clipboard
    .writeText(value)
    .then(() => {
      showNotify({ type: 'success', message: '复制成功' });
    })
    .catch(() => {
      showNotify({ type: 'warning', message: '复制失败' });
    });
};

/* 积分划转到金额 */
const showTransfer = ref<boolean>(false);
const submitTransfer = () => {
  showTransfer.value = true;
};

/* 积分提现 */
const showWithdrawal = ref(false);
const submitWithdrawal = () => {
  showWithdrawal.value = true;
};
</script>

<template>
  <div class="spread-page">
    <div class="spread-overview">
      <section class="spread-hero">
        <svg class="spread-hero__watermark" viewBox="0 0 120 120" fill="none" aria-hidden="true">
          <circle cx="82" cy="26" r="14" stroke="currentColor" stroke-width="8"/>
          <circle cx="34" cy="60" r="14" stroke="currentColor" stroke-width="8"/>
          <circle cx="82" cy="94" r="14" stroke="currentColor" stroke-width="8"/>
          <path d="m46 53 24-20M46 67l24 20" stroke="currentColor" stroke-width="7" stroke-linecap="round"/>
        </svg>

        <div class="spread-hero__top">
          <span class="spread-hero__eyebrow">
            <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor"
                 stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <circle cx="18" cy="5" r="2.5"/>
              <circle cx="6" cy="12" r="2.5"/>
              <circle cx="18" cy="19" r="2.5"/>
              <path d="m8.2 10.8 7.6-4.4M8.2 13.2l7.6 4.4"/>
            </svg>
            邀请返利
          </span>
          <span class="spread-hero__rate">返利 {{ info?.rebatePercentage ?? 0 }}%</span>
        </div>

        <div class="spread-hero__main">
          <div class="spread-hero__info">
            <h2 class="spread-hero__title">邀请好友下单</h2>
            <p class="spread-hero__sub">
              邀请下单返积分 {{ info?.rebatePercentage ?? 0 }}%
            </p>
            <p class="spread-hero__desc">有渠道可联系站长提升返利比例哦</p>
          </div>
          <div class="spread-hero__qr">
            <div class="spread-hero__qr-code">
              <n-qr-code
                  v-if="inviteUrl"
                  :value="inviteUrl"
                  :size="74"
                  :padding="5"
              />
              <span v-else class="spread-hero__qr-placeholder">···</span>
            </div>
            <span class="spread-hero__qr-label">扫码邀请好友</span>
          </div>
        </div>

        <div
            class="spread-link"
            role="button"
            tabindex="0"
            @click="onCopySidUrl(inviteUrl)"
            @keyup.enter="onCopySidUrl(inviteUrl)"
        >
          <span class="spread-link__icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor"
                 stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M10 13a5 5 0 0 0 7.1.1l2-2a5 5 0 0 0-7.1-7.1l-1.1 1.1"/>
              <path d="M14 11a5 5 0 0 0-7.1-.1l-2 2A5 5 0 0 0 12 20l1.1-1.1"/>
            </svg>
          </span>
          <span class="spread-link__url">{{ inviteUrl || '推广链接生成中...' }}</span>
          <span class="spread-link__copy">
            <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor"
                 stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <rect x="8" y="8" width="11" height="12" rx="2"/>
              <path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>
            </svg>
            复制
          </span>
        </div>
      </section>

      <section class="spread-wallet-card">
        <div class="spread-wallet-card__head">
          <div>
            <span class="spread-wallet-card__label">我的返利积分</span>
            <div class="spread-wallet-card__amount">
              {{ formatAmount(info?.rebateAmount) }}<small>积分</small>
            </div>
          </div>
          <span class="spread-wallet-card__badge">返利账户</span>
        </div>

        <div class="spread-wallet-card__stats">
          <div class="spread-stat">
            <strong>{{ info?.totalInviteCount ?? 0 }}</strong>
            <span>邀请用户</span>
          </div>
          <div class="spread-stat">
            <strong>{{ info?.totalInviteOrdersCount ?? 0 }}</strong>
            <span>邀请订单</span>
          </div>
          <div class="spread-stat">
            <strong>{{ info?.totalRebateOrdersCount ?? 0 }}</strong>
            <span>返利订单</span>
          </div>
        </div>

        <div class="spread-wallet-card__actions">
          <button
              type="button"
              class="spread-action spread-action--primary"
              @click="submitTransfer"
          >
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor"
                 stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M4 8h14M14 4l4 4-4 4"/>
              <path d="M20 16H6M10 12l-4 4 4 4"/>
            </svg>
            积分划转到金额
          </button>
          <button
              type="button"
              class="spread-action spread-action--ghost"
              @click="submitWithdrawal"
          >
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor"
                 stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M12 4v11M7.5 10.5 12 15l4.5-4.5"/>
              <path d="M5 19h14"/>
            </svg>
            积分提现
          </button>
        </div>
      </section>

      <section v-if="rebateAnnouncement" class="spread-notice-card">
        <div class="spread-notice-card__head">
          <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor"
               stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <circle cx="12" cy="12" r="9"/>
            <path d="M12 11v5M12 8h.01"/>
          </svg>
          <span>返利说明</span>
        </div>
        <div class="spread-notice-card__body">
          <common-view-md :content="rebateAnnouncement"/>
        </div>
      </section>
    </div>

    <div class="spread-tabs">
      <div class="spread-tabs__nav-wrap">
        <div
            ref="spreadTabsRef"
            class="spread-tabs__nav"
            :class="{ 'is-jelly-ready': spreadTabsIndicatorReady }"
            role="tablist"
            aria-label="返利记录"
        >
          <span ref="spreadTabsIndicatorRef" class="spread-tabs__indicator" aria-hidden="true"/>
          <button
              v-for="(tab, index) in spreadTabs"
              :key="tab"
              type="button"
              role="tab"
              class="spread-tab-btn"
              :class="{ active: active === index }"
              :aria-selected="active === index"
              @click="active = index"
          >
            {{ tab }}
          </button>
        </div>
      </div>
      <div
          v-show="active === 0"
          class="spread-tabs__panel"
          :class="{ 'bomaos-tab-panel': active === 0 }"
      >
        <mobile-user-spread-record-member :key="`member-${recordKey}`"/>
      </div>
      <div
          v-show="active === 1"
          class="spread-tabs__panel"
          :class="{ 'bomaos-tab-panel': active === 1 }"
      >
        <mobile-user-spread-record-orders :key="`orders-${recordKey}`"/>
      </div>
      <div
          v-show="active === 2"
          class="spread-tabs__panel"
          :class="{ 'bomaos-tab-panel': active === 2 }"
      >
        <mobile-user-spread-record-withdraw :key="`withdraw-${recordKey}`"/>
      </div>
    </div>

    <mobile-user-spread-transfer v-model:visible="showTransfer" @done="refreshRecords"/>
    <mobile-user-spread-withdraw v-model:visible="showWithdrawal" @done="refreshRecords"/>
  </div>
</template>

<style scoped lang="less">
.spread-page {
  box-sizing: border-box;
  min-height: 100%;
  background: var(--bomaos-back);
}

.spread-overview {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 14px 15px 4px;
}

.spread-hero {
  position: relative;
  overflow: hidden;
  box-sizing: border-box;
  padding: 16px;
  border-radius: 20px;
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
    top: -74px;
    right: -48px;
    width: 176px;
    height: 176px;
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

.spread-hero__watermark {
  position: absolute;
  right: -6px;
  bottom: -22px;
  width: 120px;
  height: 120px;
  color: #fff;
  opacity: 0.1;
  pointer-events: none;
  transform: rotate(-8deg);
}

.spread-hero__top {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.spread-hero__eyebrow {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 10px;
  border: 1px solid rgba(255, 255, 255, 0.18);
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.14);
  color: rgba(255, 255, 255, 0.94);
  font-size: 11px;
  font-weight: 600;
  line-height: 1.4;
  backdrop-filter: blur(4px);

  svg {
    flex-shrink: 0;
  }
}

.spread-hero__rate {
  padding: 4px 10px;
  border-radius: 999px;
  background: rgba(0, 0, 0, 0.16);
  color: rgba(255, 255, 255, 0.94);
  font-size: 12px;
  font-weight: 600;
  line-height: 1.4;
}

.spread-hero__main {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-top: 14px;
}

.spread-hero__info {
  flex: 1;
  min-width: 0;
}

.spread-hero__title {
  margin: 0;
  color: #fff;
  font-size: 20px;
  font-weight: 700;
  line-height: 1.35;
}

.spread-hero__sub {
  margin: 6px 0 0;
  color: rgba(255, 255, 255, 0.92);
  font-size: 13px;
  font-weight: 500;
  line-height: 1.5;
}

.spread-hero__desc {
  margin: 4px 0 0;
  color: rgba(255, 255, 255, 0.72);
  font-size: 11px;
  line-height: 1.5;
}

.spread-hero__qr {
  display: flex;
  flex-shrink: 0;
  flex-direction: column;
  align-items: center;
  gap: 4px;
}

.spread-hero__qr-code {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 86px;
  height: 86px;
  border-radius: 14px;
  background: #fff;
  box-shadow: 0 6px 16px rgba(0, 0, 0, 0.14);
}

.spread-hero__qr-placeholder {
  color: #999;
  font-size: 20px;
  letter-spacing: 2px;
}

.spread-hero__qr-label {
  color: rgba(255, 255, 255, 0.78);
  font-size: 10px;
  line-height: 1.4;
}

.spread-link {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: center;
  gap: 7px;
  box-sizing: border-box;
  min-height: 40px;
  margin-top: 14px;
  padding: 7px 8px 7px 10px;
  border: 1px solid rgba(255, 255, 255, 0.16);
  border-radius: 12px;
  background: rgba(255, 255, 255, 0.14);
  color: #fff;
  cursor: pointer;
  backdrop-filter: blur(4px);
  transition: background-color 0.18s ease;
  -webkit-tap-highlight-color: transparent;

  &:active {
    background: rgba(255, 255, 255, 0.2);
  }
}

.spread-link__icon {
  display: inline-flex;
  flex-shrink: 0;
  color: rgba(255, 255, 255, 0.88);
}

.spread-link__url {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  color: rgba(255, 255, 255, 0.88);
  font-size: 11px;
  line-height: 1.4;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.spread-link__copy {
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  gap: 4px;
  height: 26px;
  padding: 0 9px;
  border-radius: 8px;
  background: #fff;
  color: var(--bg-gradient-from);
  font-size: 11px;
  font-weight: 600;
  line-height: 1;
  box-shadow: 0 4px 10px rgba(0, 0, 0, 0.1);
}

.spread-wallet-card {
  padding: 16px 14px 14px;
  border: var(--bomaos-border-color);
  border-radius: 18px;
  background-color: var(--bomaos-background-color);
}

.spread-wallet-card__head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
}

.spread-wallet-card__label {
  color: var(--bomaos-text-color-2);
  font-size: 12px;
  line-height: 1.4;
}

.spread-wallet-card__amount {
  display: flex;
  align-items: baseline;
  gap: 5px;
  margin-top: 5px;
  color: var(--bomaos-color-primary);
  font-size: clamp(28px, 8.4vw, 34px);
  font-variant-numeric: tabular-nums;
  font-weight: 700;
  line-height: 1.1;

  small {
    color: var(--bomaos-text-color-2);
    font-size: 12px;
    font-weight: 500;
  }
}

.spread-wallet-card__badge {
  flex-shrink: 0;
  padding: 3px 9px;
  border-radius: 999px;
  background: var(--bomaos-color-1);
  color: var(--bomaos-color-primary);
  font-size: 10px;
  font-weight: 600;
  line-height: 1.5;
}

.spread-wallet-card__stats {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  margin-top: 14px;
  padding: 10px 0;
  border-radius: 12px;
  background: var(--bomaos-gray-1);
}

.spread-stat {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 3px;
  min-width: 0;
  padding: 0 6px;
  text-align: center;

  & + & {
    border-left: 1px solid color-mix(in srgb, var(--bomaos-text-color) 8%, transparent);
  }

  strong {
    color: var(--bomaos-text-color);
    font-size: 17px;
    font-variant-numeric: tabular-nums;
    font-weight: 700;
    line-height: 1.25;
  }

  span {
    color: var(--bomaos-text-color-2);
    font-size: 10px;
    line-height: 1.4;
  }
}

.spread-wallet-card__actions {
  display: flex;
  gap: 10px;
  margin-top: 14px;
}

.spread-action {
  display: inline-flex;
  flex: 1;
  align-items: center;
  justify-content: center;
  gap: 6px;
  height: 42px;
  padding: 0 8px;
  border: 1px solid transparent;
  border-radius: 12px;
  font-family: inherit;
  font-size: 13px;
  font-weight: 600;
  line-height: 1;
  cursor: pointer;
  transition: transform 0.15s ease, opacity 0.15s ease;
  -webkit-tap-highlight-color: transparent;

  &:active {
    transform: scale(0.98);
    opacity: 0.92;
  }

  svg {
    flex-shrink: 0;
  }
}

.spread-action--primary {
  background: linear-gradient(135deg, var(--bg-gradient-from) 0%, var(--bg-gradient-to) 100%);
  box-shadow: 0 8px 18px -10px color-mix(in srgb, var(--bg-gradient-from) 75%, transparent);
  color: #fff;
}

.spread-action--ghost {
  border-color: var(--bomaos-color-primary-border);
  background: var(--bomaos-color-1);
  color: var(--bomaos-color-primary);
}

.spread-notice-card {
  padding: 12px 14px;
  border: var(--bomaos-border-color);
  border-radius: 16px;
  background-color: var(--bomaos-background-color);
}

.spread-notice-card__head {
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

.spread-notice-card__body {
  color: var(--bomaos-text-color-2);
  font-size: 12px;
  line-height: 1.7;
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

  :deep(.markdown-body p) {
    margin: 0 0 6px;

    &:last-child {
      margin-bottom: 0;
    }
  }
}

.spread-tabs__nav-wrap {
  position: sticky;
  top: 0;
  z-index: 20;
  padding: 8px 15px 6px;
  background: var(--bomaos-back);
}

.spread-tabs__nav {
  position: relative;
  isolation: isolate;
  box-sizing: border-box;
  display: flex;
  align-items: center;
  padding: 3px;
  border: var(--bomaos-border-color);
  border-radius: 14px;
  background: var(--bomaos-background-color);
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.03);
}

.spread-tabs__indicator {
  position: absolute;
  top: 0;
  left: 0;
  z-index: 0;
  border-radius: 11px;
  background: linear-gradient(135deg, var(--bg-gradient-from) 0%, var(--bg-gradient-to) 100%);
  box-shadow: 0 6px 14px -8px color-mix(in srgb, var(--bg-gradient-from) 75%, transparent);
  opacity: 0;
  pointer-events: none;
  will-change: transform;
}

.spread-tabs__nav.is-jelly-ready .spread-tabs__indicator {
  opacity: 1;
}

.spread-tab-btn {
  position: relative;
  z-index: 1;
  flex: 1;
  height: 34px;
  padding: 0 4px;
  border: 0;
  border-radius: 11px;
  background: transparent;
  color: var(--bomaos-text-color-2);
  font-family: inherit;
  font-size: 13px;
  font-weight: 500;
  line-height: 1;
  cursor: pointer;
  transition:
    color 0.2s ease,
    background-color 0.2s ease,
    box-shadow 0.2s ease,
    transform 0.15s ease;

  &:active {
    transform: scale(0.97);
  }
  -webkit-tap-highlight-color: transparent;

  &.active {
    background: linear-gradient(135deg, var(--bg-gradient-from) 0%, var(--bg-gradient-to) 100%);
    box-shadow: 0 6px 14px -8px color-mix(in srgb, var(--bg-gradient-from) 75%, transparent);
    color: #fff;
    font-weight: 600;
  }
}

.spread-tabs__nav.is-jelly-ready .spread-tab-btn.active {
  background: transparent;
  box-shadow: none;
}
</style>
