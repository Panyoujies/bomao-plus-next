<script setup lang="ts">
import { computed, ref } from 'vue';
import { showNotify } from 'vant';
import {
  getResellerOrderDetail,
  getResellerOrders
} from '~/api/reseller';
import type {
  ResellerLedgerEntry,
  ResellerOrder,
  ResellerOrderStats,
  ResellerProfileSnapshot
} from '~/api/reseller/model';
import {
  formatResellerMoney,
  formatResellerTime,
  orderStatusLabel,
  orderStatusType,
  resellerLedgerStatusMap,
  resellerLedgerTypeMap
} from '~/utils/reseller';

const props = defineProps<{
  snapshot: ResellerProfileSnapshot | null;
}>();

const active = computed(() => props.snapshot?.profile?.status === 'active');

const rows = ref<ResellerOrder[]>([]);
const total = ref(0);
const page = ref(1);
const limit = ref(10);
const status = ref<number | undefined>(undefined);
const orderId = ref('');
const loading = ref(false);
const loadingMore = ref(false);
const stats = ref<ResellerOrderStats | null>(null);

const detailVisible = ref(false);
const detailLoading = ref(false);
const detail = ref<{ snapshot: ResellerOrder; ledger: ResellerLedgerEntry[] } | null>(null);

const statusOptions = [
  { label: '全部', value: undefined as number | undefined },
  { label: '未支付', value: 0 },
  { label: '已支付', value: 1 },
  { label: '等待发货', value: 2 },
  { label: '已发货', value: 3 },
  { label: '已退款', value: 1000 },
  { label: '部分退款', value: 1001 }
];

const pillTone = (type: string) => {
  if (type === 'default') return 'muted';
  return type;
};

const { data: initialOrders, pending: initialLoading } = await useAsyncData(
  'reseller-orders',
  async () => {
    if (!active.value) return null;
    try {
      return await getResellerOrders({ page: 1, limit: limit.value });
    } catch (error: any) {
      if (process.client) {
        showNotify({ type: 'warning', message: error?.message || '订单加载失败' });
      }
      return null;
    }
  },
  { default: () => null }
);

if (initialOrders.value) {
  rows.value = initialOrders.value.list || [];
  total.value = initialOrders.value.count || 0;
  stats.value = initialOrders.value.stats || null;
}

const busy = computed(() => loading.value || initialLoading.value);
const hasMore = computed(() => rows.value.length < total.value);

const fetchOrders = async (targetPage = 1, append = false) => {
  if (!active.value) return;
  if (append) {
    loadingMore.value = true;
  } else {
    loading.value = true;
  }
  try {
    const data = await getResellerOrders({
      page: targetPage,
      limit: limit.value,
      status: status.value,
      orderId: orderId.value.trim() || undefined
    });
    const list = data.list || [];
    if (append) {
      const existing = new Set(rows.value.map((item) => item.orderId));
      rows.value = [...rows.value, ...list.filter((item) => !existing.has(item.orderId))];
    } else {
      rows.value = list;
    }
    total.value = data.count || 0;
    stats.value = data.stats || null;
    page.value = targetPage;
  } catch (error: any) {
    showNotify({ type: 'warning', message: error?.message || '订单加载失败' });
  } finally {
    loading.value = false;
    loadingMore.value = false;
  }
};

const search = () => {
  fetchOrders(1, false);
};

const reset = () => {
  status.value = undefined;
  orderId.value = '';
  fetchOrders(1, false);
};

const selectStatus = (value?: number) => {
  if (status.value === value) return;
  status.value = value;
  fetchOrders(1, false);
};

const loadMore = () => {
  if (!hasMore.value || loadingMore.value) return;
  fetchOrders(page.value + 1, true);
};

const openDetail = async (row: ResellerOrder) => {
  if (!row.orderId) return;
  detailVisible.value = true;
  detailLoading.value = true;
  detail.value = null;
  try {
    detail.value = await getResellerOrderDetail(row.orderId);
  } catch (error: any) {
    showNotify({ type: 'warning', message: error?.message || '订单详情加载失败' });
    detailVisible.value = false;
  } finally {
    detailLoading.value = false;
  }
};

const prettyJson = (raw?: string) => {
  if (!raw) return '';
  try {
    return JSON.stringify(JSON.parse(raw), null, 2);
  } catch {
    return raw;
  }
};
</script>

<template>
  <div class="reseller-orders">
    <section v-if="!active" class="reseller-warning-card">
      分销商身份启用后才能查看分销订单。
    </section>

    <section class="order-stats">
      <div class="order-stat">
        <span class="order-stat__label">全部订单</span>
        <strong class="order-stat__value">{{ stats?.total ?? 0 }}</strong>
      </div>
      <div class="order-stat">
        <span class="order-stat__label">已支付</span>
        <strong class="order-stat__value">{{ stats?.paid ?? 0 }}</strong>
      </div>
      <div class="order-stat is-primary">
        <span class="order-stat__label">订单利润</span>
        <strong class="order-stat__value">¥{{ formatResellerMoney(stats?.profit) }}</strong>
      </div>
    </section>

    <section class="order-filter-card">
      <div class="order-status-scroll">
        <button
            v-for="option in statusOptions"
            :key="String(option.value ?? 'all')"
            type="button"
            class="order-status-chip"
            :class="{ active: status === option.value }"
            @click="selectStatus(option.value)"
        >
          {{ option.label }}
        </button>
      </div>

      <div class="order-search-row">
        <van-field
            v-model="orderId"
            class="bomaos-vant-field order-search-field"
            :border="false"
            clearable
            placeholder="输入订单号搜索"
            @keyup.enter="search"
        >
          <template #left-icon>
            <van-icon name="search"/>
          </template>
        </van-field>
        <button type="button" class="order-search-btn" @click="search">搜索</button>
        <button type="button" class="order-reset-btn" @click="reset">重置</button>
      </div>
    </section>

    <n-spin :show="busy">
      <div v-if="!rows.length && !busy" class="order-empty">
        <div class="order-empty__icon">
          <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8"
               stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M6 4h9a3 3 0 0 1 3 3v13H9a3 3 0 0 1-3-3V4Z"/>
            <path d="M6 15.5A2.5 2.5 0 0 1 8.5 13H18"/>
            <path d="M10 8h4"/>
          </svg>
        </div>
        <span>暂无分销订单</span>
      </div>

      <div v-else class="order-list">
        <article
            v-for="order in rows"
            :key="order.orderId"
            class="order-card"
            @click="openDetail(order)"
        >
          <div class="order-card__top">
            <span class="order-card__id">{{ order.orderId }}</span>
            <span class="order-status-pill" :class="'is-' + pillTone(orderStatusType(order.orderStatus))">
              {{ orderStatusLabel(order.orderStatus) }}
            </span>
          </div>

          <div class="order-card__product">
            {{ order.productName || '-' }}
            <span v-if="order.skuName || order.categoryName">
              （{{ order.skuName || order.categoryName }}）
            </span>
            <span class="order-card__qty">x{{ order.quantity ?? 1 }}</span>
          </div>

          <div class="order-card__buyer">
            <span>{{ order.buyerNickName || order.buyerEmail || '-' }}</span>
            <span v-if="order.domain" class="order-card__domain">{{ order.domain }}</span>
          </div>

          <div class="order-card__amounts">
            <div class="order-amount-cell">
              <span>售价</span>
              <strong>¥{{ formatResellerMoney(order.resellerAmount) }}</strong>
            </div>
            <div class="order-amount-cell">
              <span>利润</span>
              <strong :class="{ 'is-muted': order.profitEligible !== 1 }">
                {{ order.profitEligible === 1 ? `¥${formatResellerMoney(order.profitAmount)}` : '不可结算' }}
              </strong>
            </div>
            <div class="order-amount-cell">
              <span>下单时间</span>
              <em>{{ formatResellerTime(order.orderCreateTime || order.createTime) }}</em>
            </div>
          </div>

          <div class="order-card__footer">
            <span>查看订单详情</span>
            <van-icon name="arrow"/>
          </div>
        </article>
      </div>

      <button
          v-if="hasMore"
          type="button"
          class="reseller-load-more"
          :disabled="loadingMore"
          @click="loadMore"
      >
        {{ loadingMore ? '加载中...' : '加载更多' }}
      </button>
    </n-spin>

    <van-popup
        teleport="body"
        v-model:show="detailVisible"
        position="bottom"
        round
        closeable
        safe-area-inset-bottom
        class="reseller-order-popup"
        :style="{ backgroundColor: 'var(--bomaos-background-color)' }"
    >
      <div class="order-sheet">
        <div class="order-sheet__head">
          <h3>分销订单详情</h3>
          <p v-if="detail">{{ detail.snapshot.orderId }}</p>
        </div>

        <div class="order-sheet__body">
          <n-spin :show="detailLoading">
            <template v-if="detail">
              <section class="order-sheet__section">
                <div class="order-sheet__section-title">订单信息</div>
                <div class="order-sheet__product">
                  <div class="order-sheet__product-name">
                    {{ detail.snapshot.productName || '-' }}
                    <span v-if="detail.snapshot.skuName || detail.snapshot.categoryName">
                      （{{ detail.snapshot.skuName || detail.snapshot.categoryName }}）
                    </span>
                  </div>
                  <div class="order-sheet__product-meta">
                    数量 x{{ detail.snapshot.quantity }} · {{ orderStatusLabel(detail.snapshot.orderStatus) }}
                  </div>
                </div>

                <div class="order-sheet__rows">
                  <div class="order-sheet__row">
                    <span>订单号</span><strong>{{ detail.snapshot.orderId }}</strong>
                  </div>
                  <div class="order-sheet__row">
                    <span>分销域名</span><strong>{{ detail.snapshot.domain || '-' }}</strong>
                  </div>
                  <div class="order-sheet__row">
                    <span>买家</span>
                    <strong>{{ detail.snapshot.buyerEmail || detail.snapshot.buyerNickName || '-' }}</strong>
                  </div>
                  <div class="order-sheet__row">
                    <span>下单时间</span>
                    <strong>{{ formatResellerTime(detail.snapshot.orderCreateTime || detail.snapshot.createTime) }}</strong>
                  </div>
                </div>
              </section>

              <section class="order-sheet__section">
                <div class="order-sheet__section-title">金额明细</div>
                <div class="order-sheet__amount-grid">
                  <div class="order-sheet__amount-cell">
                    <span>平台底价</span>
                    <strong>¥{{ formatResellerMoney(detail.snapshot.baseAmount) }}</strong>
                  </div>
                  <div class="order-sheet__amount-cell">
                    <span>分销售价</span>
                    <strong>¥{{ formatResellerMoney(detail.snapshot.resellerAmount) }}</strong>
                  </div>
                  <div class="order-sheet__amount-cell is-profit">
                    <span>订单利润</span>
                    <strong>
                      {{ detail.snapshot.profitEligible === 1 ? `¥${formatResellerMoney(detail.snapshot.profitAmount)}` : '不可结算' }}
                    </strong>
                  </div>
                  <div class="order-sheet__amount-cell">
                    <span>已退款扣减</span>
                    <strong>¥{{ formatResellerMoney(detail.snapshot.refundDeducted) }}</strong>
                  </div>
                </div>

                <div class="order-sheet__rows">
                  <div class="order-sheet__row">
                    <span>结算资格</span>
                    <strong>
                      {{ detail.snapshot.profitEligible === 1
                        ? '可结算'
                        : detail.snapshot.profitBlockReason === 'self_dealing_owner'
                          ? '自买订单不可结算'
                          : '不可结算' }}
                    </strong>
                  </div>
                  <div class="order-sheet__row">
                    <span>定价来源</span>
                    <strong>
                      {{ detail.snapshot.pricingMode || '-' }}
                      <template v-if="detail.snapshot.ruleSource">（{{ detail.snapshot.ruleSource }}）</template>
                    </strong>
                  </div>
                </div>
              </section>

              <section class="order-sheet__section">
                <div class="order-sheet__section-title">资金流水</div>
                <div v-if="!detail.ledger.length" class="order-sheet__empty">暂无关联流水</div>
                <div v-else class="order-sheet__ledger">
                  <div v-for="entry in detail.ledger" :key="entry.id" class="order-sheet__ledger-item">
                    <div class="order-sheet__ledger-main">
                      <span class="order-sheet__ledger-type">
                        {{ resellerLedgerTypeMap[entry.type || ''] || entry.type }}
                        <em>{{ resellerLedgerStatusMap[entry.status || ''] || entry.status }}</em>
                      </span>
                      <span class="order-sheet__ledger-time">{{ formatResellerTime(entry.createTime) }}</span>
                    </div>
                    <strong :class="Number(entry.amount) < 0 ? 'is-negative' : 'is-positive'">
                      ¥{{ formatResellerMoney(entry.amount) }}
                    </strong>
                  </div>
                </div>
              </section>

              <details v-if="detail.snapshot.pricingSnapshot" class="order-sheet__json">
                <summary>查看定价快照</summary>
                <pre>{{ prettyJson(detail.snapshot.pricingSnapshot) }}</pre>
              </details>
            </template>
          </n-spin>
        </div>
      </div>
    </van-popup>
  </div>
</template>

<style scoped lang="less">
.reseller-orders {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.reseller-warning-card {
  padding: 11px 13px;
  border: 1px solid color-mix(in srgb, #f0a020 32%, transparent);
  border-radius: 12px;
  background: color-mix(in srgb, #f0a020 8%, var(--bomaos-background-color));
  color: #b87600;
  font-size: 12px;
  line-height: 1.6;
}

.order-stats {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
}

.order-stat {
  display: flex;
  flex-direction: column;
  gap: 5px;
  box-sizing: border-box;
  padding: 11px;
  border: var(--bomaos-border-color);
  border-radius: 14px;
  background: var(--bomaos-background-color);
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.03);

  &.is-primary {
    border-color: color-mix(in srgb, var(--bomaos-color-primary) 28%, transparent);
    background: linear-gradient(135deg, var(--bomaos-color-2), var(--bomaos-background-color));
  }
}

.order-stat__label {
  color: var(--bomaos-text-color-2);
  font-size: 10px;
  line-height: 1.4;
}

.order-stat__value {
  color: var(--bomaos-color-dark);
  font-size: 17px;
  font-variant-numeric: tabular-nums;
  font-weight: 700;
  line-height: 1.25;
  overflow-wrap: anywhere;

  .order-stat.is-primary & {
    color: var(--bomaos-color-primary);
  }
}

.order-filter-card {
  box-sizing: border-box;
  padding: 11px;
  border: var(--bomaos-border-color);
  border-radius: 16px;
  background: var(--bomaos-background-color);
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.03);
}

.order-status-scroll {
  display: flex;
  gap: 6px;
  overflow-x: auto;
  padding-bottom: 2px;
  scrollbar-width: none;

  &::-webkit-scrollbar {
    display: none;
  }
}

.order-status-chip {
  flex: none;
  padding: 5px 10px;
  border: 1px solid var(--bomaos-border-color);
  border-radius: 999px;
  background: var(--bomaos-gray-1);
  color: var(--bomaos-text-color-2);
  font-family: inherit;
  font-size: 11px;
  line-height: 1.4;
  white-space: nowrap;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;

  &.active {
    border-color: transparent;
    background: var(--bomaos-color-primary);
    color: #fff;
    font-weight: 600;
  }
}

.order-search-row {
  display: flex;
  align-items: stretch;
  gap: 6px;
  margin-top: 10px;
}

.order-search-field {
  flex: 1;
  min-width: 0;
}

.order-search-btn,
.order-reset-btn {
  flex: none;
  padding: 0 12px;
  border-radius: 12px;
  font-family: inherit;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
}

.order-search-btn {
  border: 0;
  background: var(--bomaos-color-primary);
  color: #fff;
}

.order-reset-btn {
  border: var(--bomaos-border-color);
  background: var(--bomaos-gray-1);
  color: var(--bomaos-text-color-2);
}

.order-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 34px 0 20px;
  color: var(--bomaos-text-color-3);
  font-size: 12px;
}

.order-empty__icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 50px;
  height: 50px;
  border-radius: 16px;
  background: var(--bomaos-background-color);
  color: var(--bomaos-gray-6);
}

.order-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.order-card {
  box-sizing: border-box;
  padding: 12px;
  border: var(--bomaos-border-color);
  border-radius: 16px;
  background: var(--bomaos-background-color);
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.03);
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;

  &:active {
    opacity: 0.94;
  }
}

.order-card__top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.order-card__id {
  overflow: hidden;
  color: var(--bomaos-text-color-3);
  font-size: 11px;
  font-variant-numeric: tabular-nums;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.order-status-pill {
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

  &.is-muted {
    background: var(--bomaos-gray-2);
    color: var(--bomaos-text-color-2);
  }
}

.order-card__product {
  margin-top: 7px;
  color: var(--bomaos-color-dark);
  font-size: 14px;
  font-weight: 600;
  line-height: 1.45;
  overflow-wrap: anywhere;
}

.order-card__qty {
  margin-left: 5px;
  color: var(--bomaos-text-color-3);
  font-size: 11px;
  font-weight: 400;
}

.order-card__buyer {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 5px 8px;
  margin-top: 5px;
  color: var(--bomaos-text-color-2);
  font-size: 11px;
  line-height: 1.45;
  overflow-wrap: anywhere;
}

.order-card__domain {
  padding: 1px 6px;
  border-radius: 5px;
  background: var(--bomaos-gray-1);
  color: var(--bomaos-text-color-3);
  font-size: 10px;
}

.order-card__amounts {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
  margin-top: 10px;
  padding: 9px 10px;
  border-radius: 11px;
  background: var(--bomaos-gray-1);
}

.order-amount-cell {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;

  span {
    color: var(--bomaos-text-color-3);
    font-size: 10px;
    line-height: 1.4;
  }

  strong {
    color: var(--bomaos-text-color);
    font-size: 14px;
    font-variant-numeric: tabular-nums;
    font-weight: 700;
    line-height: 1.35;

    &.is-muted {
      color: var(--bomaos-text-color-3);
      font-size: 12px;
      font-weight: 500;
    }
  }

  em {
    color: var(--bomaos-text-color-2);
    font-size: 10px;
    font-style: normal;
    line-height: 1.4;
  }

  &:last-child {
    grid-column: 1 / -1;
  }
}

.order-card__footer {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 2px;
  margin-top: 9px;
  color: var(--bomaos-color-primary);
  font-size: 11px;
}

.reseller-load-more {
  display: block;
  width: 100%;
  height: 42px;
  margin-top: 12px;
  border: var(--bomaos-border-color);
  border-radius: 999px;
  background: var(--bomaos-background-color);
  color: var(--bomaos-text-color-2);
  font-family: inherit;
  font-size: 13px;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;

  &:disabled {
    opacity: 0.6;
  }
}

/* 订单详情弹窗 */
.order-sheet {
  display: flex;
  flex-direction: column;
  max-height: 86vh;
  background: var(--bomaos-background-color);
  color: var(--bomaos-text-color);
}

.order-sheet__head {
  flex: none;
  padding: 16px 18px 10px;
  padding-right: 48px;
  border-bottom: var(--bomaos-border-color);

  h3 {
    margin: 0;
    color: var(--bomaos-color-dark);
    font-size: 17px;
    font-weight: 700;
  }

  p {
    margin: 4px 0 0;
    color: var(--bomaos-text-color-3);
    font-size: 11px;
    font-variant-numeric: tabular-nums;
  }
}

.order-sheet__body {
  flex: 1;
  min-height: 0;
  padding: 12px 16px 18px;
  overflow-y: auto;
  -webkit-overflow-scrolling: touch;
}

.order-sheet__section + .order-sheet__section {
  margin-top: 14px;
  padding-top: 14px;
  border-top: var(--bomaos-border-color);
}

.order-sheet__section-title {
  margin-bottom: 9px;
  color: var(--bomaos-color-dark);
  font-size: 13px;
  font-weight: 600;
}

.order-sheet__product {
  padding: 10px;
  border-radius: 11px;
  background: var(--bomaos-gray-1);
}

.order-sheet__product-name {
  color: var(--bomaos-text-color);
  font-size: 13px;
  font-weight: 600;
  line-height: 1.45;
  overflow-wrap: anywhere;
}

.order-sheet__product-meta {
  margin-top: 3px;
  color: var(--bomaos-text-color-2);
  font-size: 11px;
}

.order-sheet__rows {
  margin-top: 9px;
}

.order-sheet__row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  padding: 7px 0;
  font-size: 12px;
  line-height: 1.5;
  border-bottom: 1px dashed var(--bomaos-gray-3);

  &:last-child {
    border-bottom: 0;
  }

  span {
    flex: none;
    color: var(--bomaos-text-color-3);
  }

  strong {
    min-width: 0;
    color: var(--bomaos-text-color);
    font-weight: 500;
    text-align: right;
    overflow-wrap: anywhere;
  }
}

.order-sheet__amount-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}

.order-sheet__amount-cell {
  padding: 9px 10px;
  border-radius: 11px;
  background: var(--bomaos-gray-1);

  span {
    display: block;
    color: var(--bomaos-text-color-3);
    font-size: 10px;
  }

  strong {
    display: block;
    margin-top: 3px;
    color: var(--bomaos-text-color);
    font-size: 14px;
    font-variant-numeric: tabular-nums;
    font-weight: 700;
    overflow-wrap: anywhere;
  }

  &.is-profit strong {
    color: #18a058;
  }
}

.order-sheet__empty {
  padding: 14px 0;
  color: var(--bomaos-text-color-3);
  font-size: 12px;
  text-align: center;
}

.order-sheet__ledger {
  display: flex;
  flex-direction: column;
  gap: 7px;
}

.order-sheet__ledger-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 9px 10px;
  border-radius: 10px;
  background: var(--bomaos-gray-1);
  font-size: 12px;

  strong {
    flex: none;
    font-size: 13px;
    font-variant-numeric: tabular-nums;
  }

  .is-positive {
    color: #18a058;
  }

  .is-negative {
    color: #d03050;
  }
}

.order-sheet__ledger-main {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.order-sheet__ledger-type {
  color: var(--bomaos-text-color);
  font-weight: 500;

  em {
    margin-left: 5px;
    padding: 1px 5px;
    border-radius: 4px;
    background: var(--bomaos-background-color);
    color: var(--bomaos-text-color-2);
    font-size: 10px;
    font-style: normal;
  }
}

.order-sheet__ledger-time {
  color: var(--bomaos-text-color-3);
  font-size: 10px;
}

.order-sheet__json {
  margin-top: 14px;
  padding-top: 12px;
  border-top: var(--bomaos-border-color);

  summary {
    color: var(--bomaos-color-primary);
    font-size: 12px;
    cursor: pointer;
  }

  pre {
    margin: 9px 0 0;
    padding: 10px;
    overflow: auto;
    border-radius: 10px;
    background: #1f1f1f;
    color: #d9d9d9;
    font-size: 11px;
    line-height: 1.6;
    white-space: pre-wrap;
    word-break: break-all;
  }
}

:deep(.reseller-order-popup) {
  overflow: hidden;
  border-radius: 18px 18px 0 0 !important;
}
</style>
