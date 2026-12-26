<script setup lang="ts">
import { computed } from 'vue';
import { showNotify } from 'vant';
import { getResellerOrders } from '~/api/reseller';
import type { ResellerProfileSnapshot } from '~/api/reseller/model';
import {
  formatResellerMoney,
  formatResellerTime,
  orderStatusLabel,
  orderStatusType
} from '~/utils/reseller';

const props = defineProps<{
  snapshot: ResellerProfileSnapshot | null;
}>();

const emit = defineEmits<{
  (e: 'refresh'): void;
  (e: 'switch-tab', tab: string): void;
}>();

const requestUrl = useRequestURL();

const profile = computed(() => props.snapshot?.profile);
const active = computed(() => profile.value?.status === 'active');
const disabled = computed(() => profile.value?.status === 'disabled');
const finance = computed(() => props.snapshot?.finance);

const setupItems = computed(() => [
  {
    key: 'profile',
    tab: 'apply',
    label: '分销资料',
    description: '完成入驻审核',
    done: !!props.snapshot?.setup?.profile
  },
  {
    key: 'domain',
    tab: 'domains',
    label: '分销域名',
    description: '绑定并启用域名',
    done: !!props.snapshot?.setup?.domain
  },
  {
    key: 'site',
    tab: 'site',
    label: '站点装修',
    description: '设置品牌与公告',
    done: !!props.snapshot?.setup?.site
  },
  {
    key: 'products',
    tab: 'products',
    label: '商品定价',
    description: '上架并设置售价',
    done: !!props.snapshot?.setup?.products
  },
  {
    key: 'firstOrder',
    tab: 'orders',
    label: '首笔订单',
    description: '等待顾客下单',
    done: !!props.snapshot?.setup?.firstOrder
  }
]);

const completedSetup = computed(
  () => setupItems.value.filter((item) => item.done).length
);
const setupPercent = computed(() =>
  Math.round((completedSetup.value / setupItems.value.length) * 100)
);

const primaryDomain = computed(() => {
  const domains = props.snapshot?.domains || [];
  const primary = domains.find(
    (item) => item.isPrimary === 1 && item.status === 'active'
  );
  return primary || domains.find((item) => item.status === 'active');
});

const storeUrl = computed(() => {
  if (!primaryDomain.value?.domain) return '';
  return `${requestUrl.protocol}//${primaryDomain.value.domain}`;
});

const settlementFrozen = computed(
  () => profile.value?.settlementStatus === 'frozen'
);

const copyStoreUrl = async () => {
  if (!storeUrl.value) return;
  try {
    await navigator.clipboard.writeText(storeUrl.value);
    showNotify({ type: 'success', message: '分销站链接已复制' });
  } catch {
    showNotify({ type: 'warning', message: '复制失败，请手动复制' });
  }
};

const { data: ordersPage, pending: ordersLoading } = await useAsyncData(
  'reseller-dashboard-orders',
  async () => {
    if (!active.value) {
      return null;
    }
    try {
      return await getResellerOrders({ page: 1, limit: 5 });
    } catch (error: any) {
      if (process.client) {
        showNotify({ type: 'warning', message: error?.message || '订单加载失败' });
      }
      return null;
    }
  },
  { default: () => null }
);

const orders = computed(() => ordersPage.value?.list || []);
const stats = computed(() => ordersPage.value?.stats || null);
</script>

<template>
  <div class="reseller-dashboard">
    <section v-if="disabled" class="reseller-warning-card">
      分销商身份已被停用，暂时无法经营分销站。如有疑问请联系平台客服。
    </section>

    <section class="reseller-hero">
      <svg class="reseller-hero__watermark" viewBox="0 0 120 120" fill="none" aria-hidden="true">
        <path d="M18 42 42 64 60 22l18 42 24-22-10 50H28L18 42Z" fill="currentColor"/>
        <path d="M32 102h56" stroke="currentColor" stroke-width="8" stroke-linecap="round"/>
      </svg>

      <div class="reseller-hero__top">
        <span class="reseller-hero__eyebrow">我的分销站</span>
        <div class="reseller-hero__chips">
          <span class="reseller-chip is-success">身份已启用</span>
          <span class="reseller-chip" :class="{ 'is-danger': settlementFrozen }">
            {{ settlementFrozen ? '结算冻结' : '正常结算' }}
          </span>
        </div>
      </div>

      <div class="reseller-hero__domain">
        {{ primaryDomain?.domain || '尚未绑定生效域名' }}
      </div>

      <div class="reseller-hero__actions">
        <button type="button" class="reseller-hero__btn is-ghost" @click="emit('switch-tab', 'domains')">
          <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"
               stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <circle cx="12" cy="12" r="9"/>
            <path d="M3 12h18M12 3a15 15 0 0 1 0 18a15 15 0 0 1 0-18Z"/>
          </svg>
          管理域名
        </button>
        <a
            v-if="storeUrl"
            :href="storeUrl"
            target="_blank"
            rel="noopener"
            class="reseller-hero__btn is-solid"
        >
          访问分销站
          <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"
               stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M14 5h5v5M19 5l-8 8"/>
            <path d="M10 7H7a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2v-3"/>
          </svg>
        </a>
        <button v-if="storeUrl" type="button" class="reseller-hero__copy" aria-label="复制分销站链接" @click="copyStoreUrl">
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"
               stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <rect x="8" y="8" width="11" height="12" rx="2"/>
            <path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>
          </svg>
        </button>
      </div>
    </section>

    <section class="reseller-metrics">
      <div class="reseller-metric">
        <span class="reseller-metric__label">累计订单</span>
        <strong class="reseller-metric__value">{{ stats?.total ?? 0 }}</strong>
      </div>
      <div class="reseller-metric">
        <span class="reseller-metric__label">已支付订单</span>
        <strong class="reseller-metric__value">{{ stats?.paid ?? 0 }}</strong>
      </div>
      <div class="reseller-metric is-primary">
        <span class="reseller-metric__label">可用余额</span>
        <strong class="reseller-metric__value">¥{{ formatResellerMoney(finance?.availableAmount) }}</strong>
      </div>
      <div class="reseller-metric">
        <span class="reseller-metric__label">累计利润</span>
        <strong class="reseller-metric__value">¥{{ formatResellerMoney(finance?.totalProfit) }}</strong>
      </div>
    </section>

    <section class="reseller-card">
      <div class="reseller-card__head">
        <div>
          <div class="reseller-card__title">开店清单</div>
          <div class="reseller-card__desc">完成以下步骤，让分销站从可访问变成可运营</div>
        </div>
        <span class="reseller-progress-badge">{{ completedSetup }}/{{ setupItems.length }}</span>
      </div>

      <div class="reseller-progress">
        <span class="reseller-progress__bar" :style="{ width: setupPercent + '%' }"/>
      </div>

      <div class="reseller-setup-list">
        <button
            v-for="item in setupItems"
            :key="item.key"
            type="button"
            class="reseller-setup-item"
            :class="{ done: item.done }"
            @click="emit('switch-tab', item.tab)"
        >
          <span class="reseller-setup-item__mark">{{ item.done ? '✓' : '' }}</span>
          <span class="reseller-setup-item__text">
            <span class="reseller-setup-item__label">{{ item.label }}</span>
            <span class="reseller-setup-item__desc">{{ item.description }}</span>
          </span>
          <van-icon name="arrow" class="reseller-setup-item__arrow"/>
        </button>
      </div>
    </section>

    <section class="reseller-card">
      <div class="reseller-card__head">
        <div class="reseller-card__title">最近订单</div>
        <button type="button" class="reseller-link-btn" @click="emit('switch-tab', 'orders')">
          查看全部
          <van-icon name="arrow"/>
        </button>
      </div>

      <n-spin :show="ordersLoading">
        <div v-if="!orders.length && !ordersLoading" class="reseller-empty">
          <div class="reseller-empty__icon">
            <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8"
                 stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M6 4h9a3 3 0 0 1 3 3v13H9a3 3 0 0 1-3-3V4Z"/>
              <path d="M6 15.5A2.5 2.5 0 0 1 8.5 13H18"/>
              <path d="M10 8h4"/>
            </svg>
          </div>
          <span>还没有分销订单</span>
        </div>
        <div v-else class="reseller-order-list">
          <div v-for="order in orders" :key="order.orderId" class="reseller-order-item">
            <div class="reseller-order-item__top">
              <span class="reseller-order-item__id">{{ order.orderId }}</span>
              <span class="reseller-status-pill" :class="'is-' + orderStatusType(order.orderStatus)">
                {{ orderStatusLabel(order.orderStatus) }}
              </span>
            </div>
            <div class="reseller-order-item__product">
              {{ order.productName || '-' }}
              <span v-if="order.skuName || order.categoryName">
                （{{ order.skuName || order.categoryName }}）
              </span>
            </div>
            <div class="reseller-order-item__bottom">
              <div class="reseller-order-item__amounts">
                <span>售价 ¥{{ formatResellerMoney(order.resellerAmount) }}</span>
                <span class="is-profit">利润 ¥{{ formatResellerMoney(order.profitAmount) }}</span>
              </div>
              <span class="reseller-order-item__time">
                {{ formatResellerTime(order.orderCreateTime || order.createTime) }}
              </span>
            </div>
          </div>
        </div>
      </n-spin>
    </section>
  </div>
</template>

<style scoped lang="less">
.reseller-dashboard {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.reseller-warning-card {
  padding: 11px 13px;
  border: 1px solid rgba(255, 77, 79, 0.28);
  border-radius: 12px;
  background: color-mix(in srgb, #d03050 6%, var(--bomaos-background-color));
  color: #d03050;
  font-size: 12px;
  line-height: 1.6;
}

/* 顶部分销站卡片 */
.reseller-hero {
  position: relative;
  overflow: hidden;
  box-sizing: border-box;
  padding: 16px;
  border-radius: 20px;
  background: linear-gradient(135deg, var(--bg-gradient-from) 0%, var(--bg-gradient-to) 100%);
  box-shadow: 0 14px 30px -18px color-mix(in srgb, var(--bg-gradient-from) 75%, transparent);
  color: #fff;

  &::before {
    content: "";
    position: absolute;
    top: -72px;
    right: -48px;
    width: 172px;
    height: 172px;
    border-radius: 50%;
    background: rgba(255, 255, 255, 0.1);
    pointer-events: none;
  }
}

.reseller-hero__watermark {
  position: absolute;
  right: -14px;
  bottom: -28px;
  width: 132px;
  height: 132px;
  color: #fff;
  opacity: 0.12;
  transform: rotate(-8deg);
  pointer-events: none;
}

.reseller-hero__top {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}

.reseller-hero__eyebrow {
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.8px;
  color: rgba(255, 255, 255, 0.9);
}

.reseller-hero__chips {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
}

.reseller-chip {
  padding: 3px 8px;
  border-radius: 999px;
  background: rgba(0, 0, 0, 0.16);
  color: rgba(255, 255, 255, 0.9);
  font-size: 10px;
  line-height: 1.4;

  &.is-success {
    background: rgba(255, 255, 255, 0.18);
  }

  &.is-danger {
    background: rgba(255, 77, 79, 0.48);
    color: #fff;
  }
}

.reseller-hero__domain {
  position: relative;
  z-index: 1;
  margin-top: 12px;
  overflow: hidden;
  color: #fff;
  font-size: 20px;
  font-weight: 700;
  line-height: 1.35;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.reseller-hero__actions {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 14px;
}

.reseller-hero__btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  height: 34px;
  padding: 0 12px;
  border-radius: 999px;
  font-family: inherit;
  font-size: 12px;
  font-weight: 500;
  line-height: 1.4;
  text-decoration: none;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;

  &.is-solid {
    border: 0;
    background: #fff;
    color: var(--bomaos-color-primary);
    font-weight: 600;
  }

  &.is-ghost {
    border: 1px solid rgba(255, 255, 255, 0.28);
    background: rgba(255, 255, 255, 0.14);
    color: #fff;
  }

  &:active {
    transform: scale(0.97);
  }
}

.reseller-hero__copy {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  margin-left: auto;
  padding: 0;
  border: 1px solid rgba(255, 255, 255, 0.22);
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.12);
  color: #fff;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
}

/* 数据卡片 */
.reseller-metrics {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}

.reseller-metric {
  display: flex;
  flex-direction: column;
  gap: 6px;
  box-sizing: border-box;
  padding: 13px;
  border: var(--bomaos-border-color);
  border-radius: 14px;
  background: var(--bomaos-background-color);
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.03);

  &.is-primary {
    border-color: color-mix(in srgb, var(--bomaos-color-primary) 28%, transparent);
    background: linear-gradient(135deg, var(--bomaos-color-2), var(--bomaos-background-color));
  }
}

.reseller-metric__label {
  color: var(--bomaos-text-color-2);
  font-size: 11px;
  line-height: 1.4;
}

.reseller-metric__value {
  color: var(--bomaos-color-dark);
  font-size: 20px;
  font-variant-numeric: tabular-nums;
  font-weight: 700;
  line-height: 1.2;
  overflow-wrap: anywhere;

  .reseller-metric.is-primary & {
    color: var(--bomaos-color-primary);
  }
}

/* 卡片通用 */
.reseller-card {
  box-sizing: border-box;
  padding: 14px;
  border: var(--bomaos-border-color);
  border-radius: 16px;
  background: var(--bomaos-background-color);
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.03);
}

.reseller-card__head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 12px;
}

.reseller-card__title {
  color: var(--bomaos-color-dark);
  font-size: 14px;
  font-weight: 600;
  line-height: 1.4;
}

.reseller-card__desc {
  margin-top: 3px;
  color: var(--bomaos-text-color-2);
  font-size: 11px;
  line-height: 1.5;
}

.reseller-progress-badge {
  flex: none;
  padding: 3px 9px;
  border-radius: 999px;
  background: var(--bomaos-color-2);
  color: var(--bomaos-color-primary);
  font-size: 11px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}

.reseller-progress {
  height: 5px;
  margin-bottom: 12px;
  overflow: hidden;
  border-radius: 999px;
  background: var(--bomaos-gray-2);
}

.reseller-progress__bar {
  display: block;
  height: 100%;
  border-radius: inherit;
  background: linear-gradient(90deg, var(--bg-gradient-from), var(--bg-gradient-to));
  transition: width 0.3s ease;
}

.reseller-setup-list {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.reseller-setup-item {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  padding: 9px 4px;
  border: 0;
  border-radius: 10px;
  background: transparent;
  color: inherit;
  font-family: inherit;
  text-align: left;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;

  & + & {
    border-top: 1px dashed var(--bomaos-gray-3);
  }

  &:active {
    background: var(--bomaos-hover-color);
  }
}

.reseller-setup-item__mark {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 21px;
  height: 21px;
  border: 1.5px solid var(--bomaos-gray-4);
  border-radius: 50%;
  color: #fff;
  font-size: 11px;
  font-weight: 700;

  .reseller-setup-item.done & {
    border-color: #18a058;
    background: #18a058;
  }
}

.reseller-setup-item__text {
  display: flex;
  flex: 1;
  min-width: 0;
  flex-direction: column;
  gap: 1px;
}

.reseller-setup-item__label {
  color: var(--bomaos-text-color);
  font-size: 13px;
  font-weight: 500;
  line-height: 1.4;
}

.reseller-setup-item__desc {
  color: var(--bomaos-text-color-3);
  font-size: 11px;
  line-height: 1.4;
}

.reseller-setup-item__arrow {
  flex: none;
  color: var(--bomaos-gray-6);
  font-size: 13px;
}

.reseller-link-btn {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding: 2px 0;
  border: 0;
  background: transparent;
  color: var(--bomaos-color-primary);
  font-family: inherit;
  font-size: 12px;
  cursor: pointer;
}

.reseller-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 22px 0 18px;
  color: var(--bomaos-text-color-3);
  font-size: 12px;
}

.reseller-empty__icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 46px;
  height: 46px;
  border-radius: 14px;
  background: var(--bomaos-gray-1);
  color: var(--bomaos-gray-6);
}

.reseller-order-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.reseller-order-item {
  padding: 10px 11px;
  border-radius: 12px;
  background: var(--bomaos-gray-1);
}

.reseller-order-item__top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.reseller-order-item__id {
  overflow: hidden;
  color: var(--bomaos-text-color-3);
  font-size: 11px;
  font-variant-numeric: tabular-nums;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.reseller-status-pill {
  flex: none;
  padding: 2px 7px;
  border-radius: 999px;
  background: var(--bomaos-gray-2);
  color: var(--bomaos-text-color-2);
  font-size: 10px;
  line-height: 1.4;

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

  &.is-info {
    background: var(--bomaos-color-2);
    color: var(--bomaos-color-primary);
  }
}

.reseller-order-item__product {
  margin-top: 6px;
  overflow: hidden;
  color: var(--bomaos-text-color);
  font-size: 13px;
  font-weight: 500;
  line-height: 1.45;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.reseller-order-item__bottom {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 8px;
  margin-top: 6px;
}

.reseller-order-item__amounts {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 10px;
  color: var(--bomaos-text-color-2);
  font-size: 11px;
  font-variant-numeric: tabular-nums;

  .is-profit {
    color: #18a058;
    font-weight: 600;
  }
}

.reseller-order-item__time {
  flex: none;
  color: var(--bomaos-text-color-3);
  font-size: 10px;
  font-variant-numeric: tabular-nums;
}
</style>
