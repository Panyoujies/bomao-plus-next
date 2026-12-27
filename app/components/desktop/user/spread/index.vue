<script setup lang="ts">
import {useMemberStore} from "~/store/useMemberStore";
import {useSettingStore} from "~/store/useSettingStore";
import type {StoreSetting} from "~/api/settings/store-setting/model";

const setting = useSettingStore().setting || ({} as StoreSetting);

const memberStore = useMemberStore();
memberStore.fetchMemberInfo();

const { info } = storeToRefs(useMemberStore());
const requestURL = useRequestURL();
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

/**
 * 复制推广链接
 */
const onCopySidUrl = (value: string) => {
  if (!value) {
    message.warning('推广链接尚未加载完成');
    return;
  }
  if (!navigator.clipboard) {
    message.warning("当前浏览器不支持复制，请手动复制");
    return;
  }
  navigator.clipboard.writeText(value)
      .then(() => {
        message.success('复制成功')
      })
      .catch(err => {
        message.error('复制失败')
      });
}

/* 划转积分到金额 */
const showTransfer = ref(false);
const submitTransfer = () => {
  showTransfer.value = true;
}

/* 积分提现 */
const showWithdrawal = ref(false);
const submitWithdrawal = ()  => {
  showWithdrawal.value = true;
}

const active = ref(0);
const spreadTabsRef = ref<HTMLElement | null>(null);
const spreadTabsIndicatorRef = ref<HTMLElement | null>(null);
const { ready: spreadTabsIndicatorReady } = useJellyIndicator(
    spreadTabsRef,
    spreadTabsIndicatorRef,
    active,
    { buttonSelector: '.spread-tab-btn' }
);
const spreadTabs = ['邀请用户', '返利订单', '积分划转/提现'];
const rebateAnnouncement = computed(() =>
  String(setting.rebateAnnouncement || '').trim()
);

useHead({
  title: '邀请返利 - ' + setting.websiteName,
  meta: [
    { name: 'Keywords', content: setting.keywords },
    { name: 'description', content: setting.description },
  ],
})
</script>

<template>
  <div class="desktop-spread-page">
    <div class="spread-overview-grid">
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
            <p class="spread-hero__sub">邀请下单返积分 {{ info?.rebatePercentage ?? 0 }}%</p>
            <p class="spread-hero__desc">有渠道可联系站长提升返利比例哦</p>
          </div>
          <div class="spread-hero__qr">
            <div class="spread-hero__qr-code">
              <n-qr-code
                  v-if="inviteUrl"
                  :value="inviteUrl"
                  :size="76"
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
          <button type="button" class="spread-action spread-action--primary" @click="submitTransfer">
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor"
                 stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M4 8h14M14 4l4 4-4 4"/>
              <path d="M20 16H6M10 12l-4 4 4 4"/>
            </svg>
            积分划转到金额
          </button>
          <button type="button" class="spread-action spread-action--ghost" @click="submitWithdrawal">
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor"
                 stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M12 4v11M7.5 10.5 12 15l4.5-4.5"/>
              <path d="M5 19h14"/>
            </svg>
            积分提现
          </button>
        </div>
      </section>
    </div>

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

    <section class="spread-records-card">
      <div
          ref="spreadTabsRef"
          class="spread-tabs"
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
      <div class="spread-records-card__body">
        <div
            v-show="active === 0"
            :class="{ 'bomaos-tab-panel': active === 0 }"
        >
          <desktop-user-spread-record-member :key="`member-${recordKey}`"/>
        </div>
        <div
            v-show="active === 1"
            :class="{ 'bomaos-tab-panel': active === 1 }"
        >
          <desktop-user-spread-record-orders :key="`orders-${recordKey}`"/>
        </div>
        <div
            v-show="active === 2"
            :class="{ 'bomaos-tab-panel': active === 2 }"
        >
          <desktop-user-spread-record-withdraw :key="`withdraw-${recordKey}`"/>
        </div>
      </div>
    </section>

    <desktop-user-spread-transfer v-model:visible="showTransfer" @done="refreshRecords"/>
    <desktop-user-spread-withdraw v-model:visible="showWithdrawal" @done="refreshRecords"/>
  </div>
</template>

<style scoped lang="less">
.desktop-spread-page {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.spread-overview-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.08fr) minmax(0, 0.92fr);
  gap: 14px;
}

.spread-hero {
  position: relative;
  overflow: hidden;
  box-sizing: border-box;
  padding: 17px 18px;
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
  transform: rotate(-8deg);
  pointer-events: none;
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
}

.spread-hero__rate {
  padding: 4px 10px;
  border-radius: 999px;
  background: rgba(0, 0, 0, 0.16);
  color: rgba(255, 255, 255, 0.94);
  font-size: 12px;
  font-weight: 600;
}

.spread-hero__main {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-top: 13px;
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
  margin: 5px 0 0;
  color: rgba(255, 255, 255, 0.92);
  font-size: 13px;
  font-weight: 500;
}

.spread-hero__desc {
  margin: 3px 0 0;
  color: rgba(255, 255, 255, 0.72);
  font-size: 11px;
}

.spread-hero__qr {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  flex: none;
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
}

.spread-hero__qr-label {
  color: rgba(255, 255, 255, 0.78);
  font-size: 10px;
}

.spread-link {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: center;
  gap: 7px;
  box-sizing: border-box;
  min-height: 40px;
  margin-top: 13px;
  padding: 7px 8px 7px 10px;
  border: 1px solid rgba(255, 255, 255, 0.16);
  border-radius: 12px;
  background: rgba(255, 255, 255, 0.14);
  color: #fff;
  cursor: pointer;
  backdrop-filter: blur(4px);
  transition: background-color 0.18s ease;

  &:hover {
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
}

.spread-wallet-card {
  display: flex;
  flex-direction: column;
  box-sizing: border-box;
  padding: 16px;
  border: var(--bomaos-border-color);
  border-radius: 18px;
  background: var(--bomaos-background-color);
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.03);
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
}

.spread-wallet-card__amount {
  display: flex;
  align-items: baseline;
  gap: 5px;
  margin-top: 5px;
  color: var(--bomaos-color-primary);
  font-size: 32px;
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
}

.spread-wallet-card__stats {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  margin-top: 13px;
  padding: 10px 0;
  border-radius: 12px;
  background: var(--bomaos-gray-1);
}

.spread-stat {
  text-align: center;

  strong {
    display: block;
    color: var(--bomaos-color-dark);
    font-size: 17px;
    font-variant-numeric: tabular-nums;
    font-weight: 700;
    line-height: 1.3;
  }

  span {
    display: block;
    margin-top: 2px;
    color: var(--bomaos-text-color-2);
    font-size: 10px;
  }
}

.spread-wallet-card__actions {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 9px;
  margin-top: auto;
  padding-top: 13px;
}

.spread-action {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  height: 40px;
  padding: 0 10px;
  border-radius: 12px;
  font-family: inherit;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  transition: opacity 0.18s ease, transform 0.15s ease;

  &:active {
    opacity: 0.88;
    transform: scale(0.98);
  }
}

.spread-action--primary {
  border: 0;
  background: var(--bomaos-color-primary);
  color: #fff;
  box-shadow: 0 5px 14px -8px color-mix(in srgb, var(--bomaos-color-primary) 70%, transparent);
}

.spread-action--ghost {
  border: 1px solid var(--bomaos-color-primary-border);
  background: var(--bomaos-color-2);
  color: var(--bomaos-color-primary);
}

.spread-notice-card {
  padding: 13px 15px;
  border: var(--bomaos-border-color);
  border-radius: 16px;
  background: var(--bomaos-background-color);
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.03);
}

.spread-notice-card__head {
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

.spread-notice-card__body {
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

.spread-records-card {
  overflow: hidden;
  border: var(--bomaos-border-color);
  border-radius: 16px;
  background: var(--bomaos-background-color);
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.03);
}

.spread-tabs {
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

.spread-tabs__indicator {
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

.spread-tabs.is-jelly-ready .spread-tabs__indicator {
  opacity: 1;
}

.spread-tab-btn {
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

.spread-tabs.is-jelly-ready .spread-tab-btn.active {
  background: transparent;
  box-shadow: none;
}

.spread-records-card__body {
  padding: 12px 14px 16px;
}

@media (max-width: 1100px) {
  .spread-overview-grid {
    grid-template-columns: 1fr;
  }
}
</style>