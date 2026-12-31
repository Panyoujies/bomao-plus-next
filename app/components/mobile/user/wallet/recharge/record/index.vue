<template>
  <div class="records-page">
    <!-- 首次加载骨架 -->
    <div v-if="!initialized" class="record-list">
      <div v-for="n in 3" :key="n" class="record-skeleton">
        <div class="record-skeleton__head">
          <n-skeleton circle style="width: 42px; height: 42px;"/>
          <div class="record-skeleton__main">
            <n-skeleton text style="width: 52%; height: 16px;"/>
            <n-skeleton text style="width: 34%; height: 12px; margin-top: 8px;"/>
          </div>
          <n-skeleton text style="width: 72px; height: 18px;"/>
        </div>
        <div class="record-skeleton__strip">
          <n-skeleton text style="width: 42%; height: 12px;"/>
          <n-skeleton text style="width: 38%; height: 12px;"/>
        </div>
        <n-skeleton text style="width: 62%; height: 12px; margin-top: 12px;"/>
      </div>
    </div>

    <!-- 空状态 -->
    <div v-else-if="list.length === 0" class="records-empty">
      <div class="records-empty__icon" aria-hidden="true">
        <svg viewBox="0 0 24 24" width="34" height="34" fill="none" stroke="currentColor"
             stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
          <rect x="3" y="6" width="18" height="13" rx="3"/>
          <path d="M3 10h18"/>
          <circle cx="16.5" cy="14.5" r="1.2" fill="currentColor" stroke="none"/>
        </svg>
      </div>
      <p class="records-empty__title">{{ errorMessage ? '加载失败' : '暂无余额记录' }}</p>
      <p class="records-empty__desc">
        {{ errorMessage || '充值金额到账后会显示在这里' }}
      </p>
      <van-button
          v-if="errorMessage"
          round
          size="small"
          class="records-empty__btn"
          @click="reload"
      >
        重新加载
      </van-button>
    </div>

    <!-- 充值/余额记录列表 -->
    <template v-else>
      <div class="record-list">
        <article
            v-for="item in list"
            :key="item.rechargeId"
            class="recharge-card"
            :class="`is-status-${statusKey(item.status)}`"
        >
          <div class="recharge-card__head">
            <div
                class="recharge-card__icon"
                :style="{ '--pay-color': paymentColor(item.paymentType) }"
            >
              <img
                  v-if="paymentIcon(item.paymentType)"
                  :src="paymentIcon(item.paymentType)"
                  :alt="paymentName(item.paymentType, item.paymentName)"
              />
              <svg v-else viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor"
                   stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <rect x="3" y="6" width="18" height="13" rx="2.5"/>
                <path d="M3 10h18"/>
              </svg>
            </div>
            <div class="recharge-card__main">
              <div class="recharge-card__title-row">
                <span class="recharge-card__title">{{ item.name || '充值金额' }}</span>
                <span class="status-pill">{{ statusText(item.status) }}</span>
              </div>
              <div class="recharge-card__time">
                {{ formatDateTime(item.paymentTime || item.createTime) }}
              </div>
            </div>
            <div class="recharge-card__amount">
              <span class="recharge-card__sign">+</span>{{ formatAmount(item.totalAmount) }}<small>金额</small>
            </div>
          </div>

          <div class="recharge-card__info">
            <div class="info-cell">
              <span class="info-cell__label">支付方式</span>
              <span class="info-cell__value">
                <span
                    class="info-cell__dot"
                    :style="{ backgroundColor: paymentColor(item.paymentType) }"
                />
                {{ paymentName(item.paymentType, item.paymentName) }}
              </span>
            </div>
            <div class="info-cell info-cell--right">
              <span class="info-cell__label">状态</span>
              <span class="info-cell__value info-cell__value--strong">
                {{ statusText(item.status) }}
              </span>
            </div>
          </div>

          <div class="recharge-card__order">
            <span class="recharge-card__order-label">订单号</span>
            <span class="recharge-card__order-value">{{ item.rechargeId || '-' }}</span>
          </div>
        </article>
      </div>

      <div class="records-footer">
        <van-button
            v-if="!disabled"
            round
            class="records-more-btn"
            :loading="loading"
            :disabled="loading"
            loading-text="加载中..."
            @click="handleInfiniteOnLoad"
        >
          加载更多
        </van-button>
        <span v-else class="records-finished">已经到底啦</span>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { showNotify } from 'vant';
import { pageRechargeRecords } from '@/api/income/recharge-record';
import type { RechargeRecord } from '@/api/income/recharge-record/model';
import { formatAmount, getNameAndColor, getPaymentName } from '~/utils/common-util';

const PAGE_SIZE = 10;

const dayjs = useDayjs();
const list = ref<RechargeRecord[]>([]);
const total = ref(0);
const page = ref(0);
const loading = ref(false);
const initialized = ref(false);
const disabled = ref(false);
const errorMessage = ref('');

const paymentInfo = (type?: string) => getNameAndColor(type || '');

const paymentName = (type?: string, configuredName?: string) =>
  getPaymentName(type, configuredName, '金额支付');

const paymentColor = (type?: string) =>
  paymentInfo(type)?.color || 'var(--bomaos-color-primary)';

const paymentIcon = (type?: string) => paymentInfo(type)?.icon || '';

const formatDateTime = (value?: string | null) => {
  if (!value) return '-';
  const date = dayjs(value);
  return date.isValid() ? date.format('YYYY-MM-DD HH:mm') : String(value);
};

const statusKey = (status?: number) => {
  switch (status) {
    case 0:
      return 'pending';
    case 2:
      return 'consumed';
    case 3:
      return 'refunded';
    case 4:
      return 'credited';
    default:
      return 'success';
  }
};

const statusText = (status?: number) => {
  switch (status) {
    case 0:
      return '未充值';
    case 1:
      return '已充值';
    case 2:
      return '已消费';
    case 3:
      return '已退回';
    case 4:
      return '已入账';
    default:
      return '已充值';
  }
};

const query = async (pageNo: number) => {
  loading.value = true;
  errorMessage.value = '';
  try {
    const res = await pageRechargeRecords({ limit: PAGE_SIZE, page: pageNo });
    const rows = res?.list ?? [];
    if (pageNo === 1) {
      list.value = [...rows];
    } else {
      list.value = [...list.value, ...rows];
    }
    page.value = pageNo;
    total.value = Number(res?.count ?? 0);
    disabled.value = rows.length === 0 || list.value.length >= total.value;
  } catch (e: any) {
    errorMessage.value = e?.message || '加载失败，请稍后重试';
    if (list.value.length > 0) {
      showNotify({ type: 'warning', message: errorMessage.value });
    }
  } finally {
    loading.value = false;
    initialized.value = true;
  }
};

const handleInfiniteOnLoad = () => {
  if (loading.value || disabled.value) return;
  const nextPage = list.value.length === 0 ? 1 : page.value + 1;
  void query(nextPage);
};

const reload = () => {
  if (loading.value) return;
  page.value = 0;
  disabled.value = false;
  errorMessage.value = '';
  void query(1);
};

onMounted(() => {
  handleInfiniteOnLoad();
});
</script>

<style scoped lang="less">
.records-page {
  padding: 12px 12px 4px;
}

.record-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.recharge-card,
.record-skeleton {
  padding: 14px;
  border: var(--bomaos-border-color);
  border-radius: 14px;
  background: var(--bomaos-background-color);
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.03);
}

.recharge-card {
  --status-color: #18a058;
  --status-soft: color-mix(in srgb, var(--status-color) 12%, transparent);

  &.is-status-pending {
    --status-color: #d97706;
  }

  &.is-status-consumed {
    --status-color: #3b82f6;
  }

  &.is-status-refunded {
    --status-color: #d03050;
  }

  &.is-status-credited {
    --status-color: #0d9488;
  }
}

.recharge-card__head {
  display: flex;
  align-items: center;
  gap: 10px;
}

.recharge-card__icon {
  --pay-color: var(--bomaos-color-primary);
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 42px;
  height: 42px;
  border: 1px solid color-mix(in srgb, var(--pay-color) 20%, transparent);
  border-radius: 12px;
  background: color-mix(in srgb, var(--pay-color) 11%, var(--bomaos-background-color));
  color: var(--pay-color);
  font-size: 19px;

  img {
    width: 24px;
    height: 24px;
    object-fit: contain;
  }
}

.recharge-card__main {
  flex: 1;
  min-width: 0;
}

.recharge-card__title-row {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.recharge-card__title {
  overflow: hidden;
  color: var(--bomaos-text-color);
  font-size: 15px;
  font-weight: 600;
  line-height: 1.35;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.status-pill {
  flex: none;
  padding: 1px 7px;
  border-radius: 999px;
  background: var(--status-soft);
  color: var(--status-color);
  font-size: 10px;
  font-weight: 600;
  line-height: 1.6;
  white-space: nowrap;
}

.recharge-card__time {
  margin-top: 4px;
  color: var(--bomaos-text-color-3);
  font-size: 11px;
  line-height: 1.4;
  font-variant-numeric: tabular-nums;
}

.recharge-card__amount {
  flex: none;
  display: inline-flex;
  align-items: baseline;
  color: var(--status-color);
  font-size: 18px;
  font-weight: 700;
  line-height: 1.2;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;

  small {
    margin-left: 3px;
    font-size: 11px;
    font-weight: 500;
  }
}

.recharge-card__sign {
  margin-right: 1px;
  font-size: 15px;
}

.recharge-card__info {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-top: 12px;
  padding: 9px 10px;
  border-radius: 10px;
  background: var(--bomaos-gray-1);
}

.info-cell {
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;

  &--right {
    align-items: flex-end;
    text-align: right;
  }
}

.info-cell__label {
  color: var(--bomaos-text-color-3);
  font-size: 10px;
  line-height: 1.3;
}

.info-cell__value {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  overflow: hidden;
  max-width: 100%;
  color: var(--bomaos-text-color-2);
  font-size: 12px;
  font-weight: 500;
  line-height: 1.4;
  text-overflow: ellipsis;
  white-space: nowrap;

  &--strong {
    color: var(--bomaos-text-color);
    font-weight: 600;
  }
}

.info-cell__dot {
  flex: none;
  width: 7px;
  height: 7px;
  border-radius: 50%;
}

.recharge-card__order {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-top: 10px;
  padding-top: 9px;
  border-top: 1px dashed color-mix(in srgb, var(--bomaos-text-color) 10%, transparent);
  font-size: 11px;
  line-height: 1.5;
}

.recharge-card__order-label {
  flex: none;
  color: var(--bomaos-text-color-3);
}

.recharge-card__order-value {
  min-width: 0;
  overflow: hidden;
  color: var(--bomaos-text-color-2);
  font-variant-numeric: tabular-nums;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.record-skeleton__head {
  display: flex;
  align-items: center;
  gap: 10px;
}

.record-skeleton__main {
  flex: 1;
  min-width: 0;
}

.record-skeleton__strip {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 12px;
  padding: 9px 10px;
  border-radius: 10px;
  background: var(--bomaos-gray-1);
}

.records-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: calc(100vh - 430px);
  padding: 30px 20px;
  text-align: center;
}

.records-empty__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 72px;
  height: 72px;
  border-radius: 50%;
  background: var(--bomaos-color-2);
  color: var(--bomaos-color-primary);
}

.records-empty__title {
  margin: 14px 0 0;
  color: var(--bomaos-text-color);
  font-size: 15px;
  font-weight: 600;
}

.records-empty__desc {
  margin: 6px 0 0;
  color: var(--bomaos-text-color-3);
  font-size: 12px;
  line-height: 1.6;
}

.records-empty__btn {
  margin-top: 16px;
  padding: 0 18px;
  border: var(--bomaos-border-color);
  background: var(--bomaos-background-color);
  color: var(--bomaos-text-color);
  font-family: inherit;
  font-size: 12px;
}

.records-footer {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px 0 18px;
}

.records-more-btn {
  min-width: 128px;
  height: 36px;
  border: var(--bomaos-border-color);
  background: var(--bomaos-background-color);
  color: var(--bomaos-text-color-2);
  font-family: inherit;
  font-size: 12px;
  font-weight: 500;
}

.records-finished {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  color: var(--bomaos-text-color-3);
  font-size: 11px;

  &::before,
  &::after {
    content: "";
    width: 24px;
    height: 1px;
    background: var(--bomaos-gray-4);
  }
}

html.dark .recharge-card {
  --status-color: #4ade80;

  &.is-status-pending {
    --status-color: #fbbf24;
  }

  &.is-status-consumed {
    --status-color: #60a5fa;
  }

  &.is-status-refunded {
    --status-color: #f87171;
  }

  &.is-status-credited {
    --status-color: #2dd4bf;
  }
}
</style>
