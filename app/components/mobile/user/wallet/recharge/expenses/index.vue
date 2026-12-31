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
          <rect x="3" y="5" width="18" height="14" rx="3"/>
          <path d="M3 10h18"/>
          <path d="M7 15h4"/>
        </svg>
      </div>
      <p class="records-empty__title">{{ errorMessage ? '加载失败' : '暂无消费记录' }}</p>
      <p class="records-empty__desc">
        {{ errorMessage || '购买套图后的消费明细会显示在这里' }}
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

    <!-- 消费记录列表 -->
    <template v-else>
      <div class="record-list">
        <article
            v-for="item in list"
            :key="item.id"
            class="expense-card"
        >
          <div class="expense-card__head">
            <div
                class="expense-card__icon"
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
            <div class="expense-card__main">
              <div class="expense-card__title">{{ item.name || '消费支出' }}</div>
              <div class="expense-card__time">{{ formatDateTime(item.createTime) }}</div>
            </div>
            <div class="expense-card__amount">
              <span class="expense-card__sign">-</span>{{ formatAmount(item.money) }}<small>金额</small>
            </div>
          </div>

          <div class="expense-card__info">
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
              <span class="info-cell__label">消费后余额</span>
              <span class="info-cell__value info-cell__value--strong">
                {{ formatAmount(item.balance) }} 金额
              </span>
            </div>
          </div>

          <div class="expense-card__order">
            <span class="expense-card__order-label">订单号</span>
            <span class="expense-card__order-value">{{ item.orderId || '-' }}</span>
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
import { pageMoneyRecords } from '~/api/income/money-record';
import type { MoneyRecord } from '~/api/income/money-record/model';
import { formatAmount, getNameAndColor, getPaymentName } from '~/utils/common-util';

const PAGE_SIZE = 10;

const dayjs = useDayjs();
const list = ref<MoneyRecord[]>([]);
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

const query = async (pageNo: number) => {
  loading.value = true;
  errorMessage.value = '';
  try {
    const res = await pageMoneyRecords({ limit: PAGE_SIZE, page: pageNo });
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

.expense-card,
.record-skeleton {
  padding: 14px;
  border: var(--bomaos-border-color);
  border-radius: 14px;
  background: var(--bomaos-background-color);
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.03);
}

.expense-card__head {
  display: flex;
  align-items: center;
  gap: 10px;
}

.expense-card__icon {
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

.expense-card__main {
  flex: 1;
  min-width: 0;
}

.expense-card__title {
  overflow: hidden;
  color: var(--bomaos-text-color);
  font-size: 15px;
  font-weight: 600;
  line-height: 1.35;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.expense-card__time {
  margin-top: 4px;
  color: var(--bomaos-text-color-3);
  font-size: 11px;
  line-height: 1.4;
  font-variant-numeric: tabular-nums;
}

.expense-card__amount {
  flex: none;
  display: inline-flex;
  align-items: baseline;
  color: var(--bomaos-color-danger);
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

.expense-card__sign {
  margin-right: 1px;
  font-size: 15px;
}

.expense-card__info {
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
    font-variant-numeric: tabular-nums;
  }
}

.info-cell__dot {
  flex: none;
  width: 7px;
  height: 7px;
  border-radius: 50%;
}

.expense-card__order {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-top: 10px;
  padding-top: 9px;
  border-top: 1px dashed color-mix(in srgb, var(--bomaos-text-color) 10%, transparent);
  font-size: 11px;
  line-height: 1.5;
}

.expense-card__order-label {
  flex: none;
  color: var(--bomaos-text-color-3);
}

.expense-card__order-value {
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
</style>
