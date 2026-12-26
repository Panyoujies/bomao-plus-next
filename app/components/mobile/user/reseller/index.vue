<script setup lang="ts">
import { computed, ref } from 'vue';
import { showNotify } from 'vant';
import { getResellerProfile } from '~/api/reseller';
import type { ResellerProfileSnapshot } from '~/api/reseller/model';
import { useSettingStore } from '~/store/useSettingStore';

const token = useCookie('token');
const setting = useSettingStore().setting;

useHead({
  title: setting?.websiteName ? `分销中心 - ${setting.websiteName}` : '分销中心',
  meta: [
    { name: 'Keywords', content: setting?.keywords || '' },
    { name: 'description', content: setting?.description || '' }
  ]
});

const tabs = [
  { key: 'dashboard', label: '工作台' },
  { key: 'apply', label: '入驻资料' },
  { key: 'domains', label: '分销域名' },
  { key: 'site', label: '站点装修' },
  { key: 'products', label: '商品定价' },
  { key: 'orders', label: '销售订单' },
  { key: 'finance', label: '财务提现' }
];

const activeTab = ref('dashboard');
const resellerTabsRef = ref<HTMLElement | null>(null);
const resellerTabsIndicatorRef = ref<HTMLElement | null>(null);
const { ready: resellerTabsIndicatorReady } = useJellyIndicator(
    resellerTabsRef,
    resellerTabsIndicatorRef,
    () => Math.max(0, tabs.findIndex((tab) => tab.key === activeTab.value)),
    { buttonSelector: '.reseller-tab-btn' }
);
const view = ref<'entry' | 'apply'>('entry');

const {
  data: snapshotData,
  pending: loading,
  refresh
} = await useAsyncData(
  'reseller-profile',
  async (): Promise<ResellerProfileSnapshot | null> => {
    if (process.server && !token.value) {
      return null;
    }
    try {
      return await getResellerProfile();
    } catch (error: any) {
      if (process.client) {
        showNotify({ type: 'warning', message: error?.message || '分销信息加载失败' });
      }
      return null;
    }
  },
  { default: () => null }
);

const snapshot = computed<ResellerProfileSnapshot | null>(
  () => snapshotData.value ?? null
);

const profile = computed(() => snapshot.value?.profile);
const profileStatus = computed(() => profile.value?.status || '');
const isActive = computed(() => profileStatus.value === 'active');
const isPending = computed(() => profileStatus.value === 'pending_review');
const isRejected = computed(() => profileStatus.value === 'rejected');
const isDisabled = computed(() => profileStatus.value === 'disabled');

const statusMeta = computed(() => {
  switch (profileStatus.value) {
    case 'active':
      return { label: '已启用', tone: 'success' };
    case 'pending_review':
      return { label: '待审核', tone: 'warning' };
    case 'rejected':
      return { label: '已拒绝', tone: 'danger' };
    case 'disabled':
      return { label: '已停用', tone: 'muted' };
    default:
      return { label: '未开通', tone: 'muted' };
  }
});

const entryMeta = computed(() => {
  if (isPending.value) {
    return {
      tone: 'warning',
      eyebrow: '入驻审核',
      title: '申请审核中',
      desc: '平台正在审核你的入驻申请，审核通过后即可绑定域名、配置商品价格。',
      action: '查看申请进度'
    };
  }
  if (isRejected.value) {
    return {
      tone: 'danger',
      eyebrow: '入驻审核',
      title: '申请未通过',
      desc:
        profile.value?.rejectReason ||
        '申请未通过，你可以修改资料后重新提交。',
      action: '重新申请'
    };
  }
  if (isDisabled.value) {
    return {
      tone: 'muted',
      eyebrow: '分销状态',
      title: '分销商身份已停用',
      desc: '你的分销商身份已被停用，暂不能经营分销站。如有疑问请联系平台客服。',
      action: '查看开通状态'
    };
  }
  return {
    tone: 'primary',
    eyebrow: '分销中心',
    title: '开通分校，创建你的专属分销站',
    desc: '提交申请并通过平台审核后，即可拥有独立域名、白标站点和专属商品定价能力。',
    action: '开通分校申请'
  };
});

const benefits = [
  { title: '独立域名与白标站点', desc: '打造属于你的专属品牌站点' },
  { title: '商品与规格自由定价', desc: '赚取平台价与售价之间的差额' },
  { title: '订单利润自动入账', desc: '利润自动结算，支持余额提现' },
  { title: '统一后台管理', desc: '订单、流水与结算一站查看' }
];

const load = async () => {
  await refresh();
};

const switchTab = (tab: string) => {
  activeTab.value = tab;
};
</script>

<template>
  <div class="reseller-page">
    <n-spin :show="loading">
      <template v-if="isActive">
        <div v-if="snapshot && snapshot.enabled === false" class="reseller-alert">
          分销商功能暂未开放，请联系平台管理员。
        </div>

        <div class="reseller-tabs-wrap">
          <div
              ref="resellerTabsRef"
              class="reseller-tabs"
              :class="{ 'is-jelly-ready': resellerTabsIndicatorReady }"
              role="tablist"
              aria-label="分销中心"
          >
            <span ref="resellerTabsIndicatorRef" class="reseller-tabs__indicator" aria-hidden="true"/>
            <button
                v-for="tab in tabs"
                :key="tab.key"
                type="button"
                role="tab"
                class="reseller-tab-btn"
                :class="{ active: activeTab === tab.key }"
                :aria-selected="activeTab === tab.key"
                @click="activeTab = tab.key"
            >
              {{ tab.label }}
            </button>
          </div>
        </div>

        <div :key="activeTab" class="reseller-content bomaos-tab-panel">
          <mobile-user-reseller-dashboard
              v-if="activeTab === 'dashboard'"
              :snapshot="snapshot"
              @refresh="load"
              @switch-tab="switchTab"
          />
          <mobile-user-reseller-apply
              v-else-if="activeTab === 'apply'"
              :snapshot="snapshot"
              @refresh="load"
          />
          <mobile-user-reseller-domains
              v-else-if="activeTab === 'domains'"
              :snapshot="snapshot"
              @refresh="load"
          />
          <mobile-user-reseller-site-config
              v-else-if="activeTab === 'site'"
              :snapshot="snapshot"
              @refresh="load"
          />
          <mobile-user-reseller-products
              v-else-if="activeTab === 'products'"
              :snapshot="snapshot"
          />
          <mobile-user-reseller-orders
              v-else-if="activeTab === 'orders'"
              :snapshot="snapshot"
          />
          <mobile-user-reseller-finance
              v-else-if="activeTab === 'finance'"
              :snapshot="snapshot"
              @refresh="load"
          />
        </div>
      </template>

      <template v-else>
        <template v-if="view === 'entry'">
          <section class="reseller-entry-hero" :class="'tone-' + entryMeta.tone">
            <svg class="reseller-entry-hero__watermark" viewBox="0 0 120 120" fill="none" aria-hidden="true">
              <path d="M18 42 42 64 60 22l18 42 24-22-10 50H28L18 42Z" fill="currentColor"/>
              <path d="M32 102h56" stroke="currentColor" stroke-width="8" stroke-linecap="round"/>
            </svg>
            <div class="reseller-entry-hero__top">
              <span class="reseller-entry-hero__eyebrow">{{ entryMeta.eyebrow }}</span>
              <span class="reseller-entry-hero__status">{{ statusMeta.label }}</span>
            </div>
            <h2 class="reseller-entry-hero__title">{{ entryMeta.title }}</h2>
            <p class="reseller-entry-hero__desc">{{ entryMeta.desc }}</p>
            <div v-if="profile?.reviewedAt && (isPending || isRejected || isActive)" class="reseller-entry-hero__meta">
              审核时间：{{ profile.reviewedAt }}
            </div>
            <button
                type="button"
                class="reseller-entry-hero__btn"
                @click="view = 'apply'"
            >
              {{ entryMeta.action }}
              <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor"
                   stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="m9 6 6 6-6 6"/>
              </svg>
            </button>
          </section>

          <div v-if="snapshot && snapshot.enabled === false" class="reseller-alert">
            分销商功能暂未开放，请联系平台管理员。
          </div>

          <section class="reseller-benefits-card">
            <div class="reseller-section-title">
              <span class="reseller-section-title__bar"/>
              <span>分销商权益</span>
            </div>
            <div class="reseller-benefit-list">
              <div v-for="(item, index) in benefits" :key="index" class="reseller-benefit-item">
                <span class="reseller-benefit-item__check">✓</span>
                <div class="reseller-benefit-item__text">
                  <div class="reseller-benefit-item__title">{{ item.title }}</div>
                  <div class="reseller-benefit-item__desc">{{ item.desc }}</div>
                </div>
              </div>
            </div>
          </section>

          <button type="button" class="reseller-refresh-btn" @click="load">
            刷新状态
          </button>
        </template>

        <template v-else>
          <div class="reseller-apply-top">
            <button type="button" class="reseller-apply-back" @click="view = 'entry'">
              <van-icon name="arrow-left"/>
              <span>返回</span>
            </button>
            <span class="reseller-apply-top__title">申请入驻</span>
          </div>
          <mobile-user-reseller-apply :snapshot="snapshot" @refresh="load"/>
        </template>
      </template>
    </n-spin>
  </div>
</template>

<style scoped lang="less">
.reseller-page {
  box-sizing: border-box;
  min-height: 100%;
  padding: 12px 15px 26px;
  background: var(--bomaos-back);
  color: var(--bomaos-text-color);
}

.reseller-alert {
  margin-bottom: 12px;
  padding: 11px 13px;
  border-radius: 12px;
  background: color-mix(in srgb, var(--bomaos-color-primary) 8%, var(--bomaos-background-color));
  color: var(--bomaos-text-color-2);
  font-size: 12px;
  line-height: 1.6;
}

/* 顶部横向标签 */
.reseller-tabs-wrap {
  position: sticky;
  top: 0;
  z-index: 30;
  margin: 0 -15px 12px;
  padding: 8px 15px;
  background: color-mix(in srgb, var(--bomaos-back) 88%, transparent);
  -webkit-backdrop-filter: blur(14px) saturate(150%);
  backdrop-filter: blur(14px) saturate(150%);
  border-bottom: 1px solid color-mix(in srgb, var(--bomaos-text-color) 7%, transparent);
}

.reseller-tabs {
  position: relative;
  isolation: isolate;
  display: flex;
  align-items: center;
  gap: 8px;
  overflow-x: auto;
  scrollbar-width: none;

  &::-webkit-scrollbar {
    display: none;
  }
}

.reseller-tabs__indicator {
  position: absolute;
  top: 0;
  left: 0;
  z-index: 0;
  border-radius: 999px;
  background: var(--bomaos-color-primary);
  box-shadow: 0 4px 12px color-mix(in srgb, var(--bomaos-color-primary) 28%, transparent);
  opacity: 0;
  pointer-events: none;
  will-change: transform;
}

.reseller-tabs.is-jelly-ready .reseller-tabs__indicator {
  opacity: 1;
}

.reseller-tab-btn {
  position: relative;
  z-index: 1;
  flex: none;
  padding: 8px 14px;
  border: 1px solid var(--bomaos-border-color);
  border-radius: 999px;
  background: var(--bomaos-background-color);
  color: var(--bomaos-text-color-2);
  font-family: inherit;
  font-size: 13px;
  font-weight: 500;
  line-height: 1.4;
  white-space: nowrap;
  cursor: pointer;
  transition: background-color 0.18s ease, color 0.18s ease, border-color 0.18s ease, box-shadow 0.18s ease, transform 0.15s ease;
  -webkit-tap-highlight-color: transparent;

  &:active {
    transform: scale(0.96);
  }

  &.active {
    border-color: transparent;
    background: var(--bomaos-color-primary);
    color: #fff;
    box-shadow: 0 4px 12px color-mix(in srgb, var(--bomaos-color-primary) 28%, transparent);
  }
}

.reseller-tabs.is-jelly-ready .reseller-tab-btn.active {
  background: transparent;
  box-shadow: none;
}

.reseller-content {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

/* 未开通入口 */
.reseller-entry-hero {
  position: relative;
  overflow: hidden;
  box-sizing: border-box;
  padding: 18px 18px 20px;
  border-radius: 20px;
  background: linear-gradient(135deg, var(--bg-gradient-from) 0%, var(--bg-gradient-to) 100%);
  box-shadow: 0 14px 30px -18px color-mix(in srgb, var(--bg-gradient-from) 75%, transparent);
  color: #fff;

  &::before {
    content: "";
    position: absolute;
    top: -70px;
    right: -45px;
    width: 170px;
    height: 170px;
    border-radius: 50%;
    background: rgba(255, 255, 255, 0.1);
    pointer-events: none;
  }

  &.tone-warning {
    background: linear-gradient(135deg, #f0a020 0%, #c97b00 100%);
  }

  &.tone-danger {
    background: linear-gradient(135deg, #f05a5a 0%, #c73636 100%);
  }

  &.tone-muted {
    background: linear-gradient(135deg, #7a8494 0%, #525b6b 100%);
  }
}

.reseller-entry-hero__watermark {
  position: absolute;
  right: -16px;
  bottom: -30px;
  width: 140px;
  height: 140px;
  color: #fff;
  opacity: 0.12;
  transform: rotate(-8deg);
  pointer-events: none;
}

.reseller-entry-hero__top {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.reseller-entry-hero__eyebrow {
  padding: 4px 10px;
  border: 1px solid rgba(255, 255, 255, 0.2);
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.14);
  color: rgba(255, 255, 255, 0.95);
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.5px;
  line-height: 1.4;
}

.reseller-entry-hero__status {
  padding: 4px 10px;
  border-radius: 999px;
  background: rgba(0, 0, 0, 0.16);
  color: rgba(255, 255, 255, 0.92);
  font-size: 11px;
  line-height: 1.4;
}

.reseller-entry-hero__title {
  position: relative;
  z-index: 1;
  margin: 16px 0 0;
  color: #fff;
  font-size: 21px;
  font-weight: 700;
  line-height: 1.35;
}

.reseller-entry-hero__desc {
  position: relative;
  z-index: 1;
  margin: 8px 0 0;
  color: rgba(255, 255, 255, 0.85);
  font-size: 13px;
  line-height: 1.7;
}

.reseller-entry-hero__meta {
  position: relative;
  z-index: 1;
  margin-top: 8px;
  color: rgba(255, 255, 255, 0.7);
  font-size: 11px;
}

.reseller-entry-hero__btn {
  position: relative;
  z-index: 1;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  margin-top: 18px;
  padding: 10px 18px;
  border: 0;
  border-radius: 999px;
  background: #fff;
  color: var(--bomaos-color-primary);
  font-family: inherit;
  font-size: 14px;
  font-weight: 600;
  line-height: 1.4;
  box-shadow: 0 6px 16px rgba(0, 0, 0, 0.12);
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;

  &:active {
    transform: scale(0.98);
  }
}

.reseller-benefits-card,
.reseller-apply-top {
  box-sizing: border-box;
  border: var(--bomaos-border-color);
  border-radius: 16px;
  background: var(--bomaos-background-color);
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.03);
}

.reseller-benefits-card {
  padding: 14px;
}

.reseller-section-title {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 12px;
  color: var(--bomaos-color-dark);
  font-size: 14px;
  font-weight: 600;
}

.reseller-section-title__bar {
  width: 3px;
  height: 14px;
  border-radius: 999px;
  background: var(--bomaos-color-primary);
}

.reseller-benefit-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.reseller-benefit-item {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 10px 11px;
  border-radius: 12px;
  background: var(--bomaos-gray-1);
}

.reseller-benefit-item__check {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 20px;
  height: 20px;
  border-radius: 50%;
  background: var(--bomaos-color-2);
  color: var(--bomaos-color-primary);
  font-size: 11px;
  font-weight: 700;
}

.reseller-benefit-item__title {
  color: var(--bomaos-text-color);
  font-size: 13px;
  font-weight: 600;
  line-height: 1.4;
}

.reseller-benefit-item__desc {
  margin-top: 2px;
  color: var(--bomaos-text-color-2);
  font-size: 11px;
  line-height: 1.5;
}

.reseller-refresh-btn {
  display: block;
  width: 100%;
  height: 40px;
  margin-top: 12px;
  border: var(--bomaos-border-color);
  border-radius: 12px;
  background: var(--bomaos-background-color);
  color: var(--bomaos-text-color-2);
  font-family: inherit;
  font-size: 13px;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
}

.reseller-apply-top {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
  padding: 10px 12px;
}

.reseller-apply-back {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding: 4px 8px;
  border: 0;
  border-radius: 999px;
  background: transparent;
  color: var(--bomaos-color-primary);
  font-family: inherit;
  font-size: 13px;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
}

.reseller-apply-top__title {
  color: var(--bomaos-text-color);
  font-size: 14px;
  font-weight: 600;
}
</style>
