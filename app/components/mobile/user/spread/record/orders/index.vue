<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { showNotify } from 'vant';
import { formatAmount } from '~/utils/common-util';
import { pageRebateRecords } from '@/api/member/rebate-record';
import type { RebateRecord, RebateRecordParam } from '@/api/member/rebate-record/model';

const PAGE_SIZE = 10;
const dayjs = useDayjs();

const list = ref<RebateRecord[]>([]);
const total = ref(0);
const page = ref(0);
const loading = ref(false);
const refreshing = ref(false);
const initialized = ref(false);
const disabled = ref(false);
const errorMessage = ref('');

const formatDateTime = (value?: string | null) => {
  if (!value) return '-';
  const date = dayjs(value);
  return date.isValid() ? date.format('YYYY-MM-DD HH:mm') : String(value);
};

const query = async (pageNo: number) => {
  if (loading.value) return;
  loading.value = true;
  errorMessage.value = '';
  try {
    const params: RebateRecordParam = { page: pageNo, limit: PAGE_SIZE };
    const res = await pageRebateRecords(params);
    const rows = res?.list ?? [];
    if (pageNo === 1) {
      list.value = [...rows];
    } else {
      const seen = new Set(list.value.map((item) => item.id));
      list.value = [...list.value, ...rows.filter((item) => !seen.has(item.id))];
    }
    page.value = pageNo;
    total.value = Number(res?.count ?? 0);
    disabled.value = rows.length === 0 || list.value.length >= total.value;
  } catch (error: any) {
    errorMessage.value = error?.message || '加载失败，请稍后重试';
    if (list.value.length > 0) {
      showNotify({ type: 'warning', message: errorMessage.value });
    }
  } finally {
    loading.value = false;
    refreshing.value = false;
    initialized.value = true;
  }
};

const handleLoadMore = () => {
  if (loading.value || disabled.value) return;
  const nextPage = page.value === 0 ? 1 : page.value + 1;
  void query(nextPage);
};

const reload = () => {
  if (loading.value) return;
  page.value = 0;
  disabled.value = false;
  void query(1);
};

const onRefresh = () => {
  if (loading.value) {
    refreshing.value = false;
    return;
  }
  refreshing.value = true;
  page.value = 0;
  disabled.value = false;
  void query(1);
};

onMounted(() => {
  void query(1);
});
</script>

<template>
  <van-pull-refresh v-model="refreshing" class="spread-records-refresh" @refresh="onRefresh">
    <div class="spread-records">
      <div v-if="!initialized" class="record-list">
        <div v-for="n in 3" :key="n" class="record-skeleton">
          <div class="record-skeleton__head">
            <n-skeleton circle style="width: 42px; height: 42px;"/>
            <div class="record-skeleton__main">
              <n-skeleton text style="width: 58%; height: 15px;"/>
              <n-skeleton text style="width: 38%; height: 11px; margin-top: 7px;"/>
            </div>
          </div>
          <div class="record-skeleton__strip">
            <n-skeleton text style="width: 36%; height: 12px;"/>
            <n-skeleton text style="width: 32%; height: 12px;"/>
          </div>
        </div>
      </div>

      <div v-else-if="list.length === 0" class="records-empty">
        <div class="records-empty__icon" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="34" height="34" fill="none" stroke="currentColor"
               stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
            <path d="M4 8.5 12 4l8 4.5v7L12 20l-8-4.5v-7Z"/>
            <path d="M4 8.5 12 13l8-4.5M12 13v7"/>
            <path d="M8.5 6.2 16.5 10.8"/>
          </svg>
        </div>
        <p class="records-empty__title">{{ errorMessage ? '加载失败' : '暂无返利订单' }}</p>
        <p class="records-empty__desc">
          {{ errorMessage || '好友下单成功后，返利明细会显示在这里' }}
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

      <template v-else>
        <div class="record-list">
          <article
              v-for="(item, index) in list"
              :key="item.id ?? index"
              class="rebate-card"
              :class="{ 'is-refunded': item.status !== 1 }"
          >
            <div class="rebate-card__head">
              <span class="rebate-card__icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor"
                     stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M4 8.5 12 4l8 4.5v7L12 20l-8-4.5v-7Z"/>
                  <path d="M4 8.5 12 13l8-4.5M12 13v7"/>
                </svg>
              </span>
              <div class="rebate-card__main">
                <div class="rebate-card__title-row">
                  <span class="rebate-card__title">{{ item.productName || '套图订单' }}</span>
                  <span class="status-pill">
                    {{ item.status === 1 ? '已返利' : '已退款' }}
                  </span>
                </div>
                <div class="rebate-card__time">{{ formatDateTime(item.paymentTime) }} 支付</div>
              </div>
            </div>

            <div class="rebate-card__amount-row">
              <div class="amount-cell">
                <span class="amount-label">返利砖石</span>
                <strong class="amount-value amount-value--primary">
                  <template v-if="item.status === 1">+</template>{{ formatAmount(item.brokerage) }}<small>砖石</small>
                </strong>
              </div>
              <div class="amount-cell amount-cell--right">
                <span class="amount-label">订单金额</span>
                <strong class="amount-value">{{ formatAmount(item.money) }}<small>砖石</small></strong>
              </div>
            </div>

            <div class="rebate-card__footer">
              <span class="footer-label">下单用户</span>
              <span class="footer-value">
                {{ item.lowerNickName || item.lowerEmail || '未知用户' }}
              </span>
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
              @click="handleLoadMore"
          >
            加载更多
          </van-button>
          <span v-else class="records-finished">已经到底啦</span>
        </div>
      </template>
    </div>
  </van-pull-refresh>
</template>

<style scoped lang="less">
.spread-records-refresh {
  min-height: 220px;
}

.spread-records {
  padding: 12px 12px 4px;
}

.record-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.rebate-card,
.record-skeleton {
  padding: 14px;
  border: var(--bomaos-border-color);
  border-radius: 14px;
  background: var(--bomaos-background-color);
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.03);
}

.rebate-card {
  --status-color: #18a058;
  --status-soft: color-mix(in srgb, var(--status-color) 12%, transparent);

  &.is-refunded {
    --status-color: #d03050;
  }
}

.rebate-card__head {
  display: flex;
  align-items: center;
  gap: 10px;
}

.rebate-card__icon {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 42px;
  height: 42px;
  border: 1px solid color-mix(in srgb, var(--bomaos-color-primary) 20%, transparent);
  border-radius: 12px;
  background: color-mix(in srgb, var(--bomaos-color-primary) 11%, var(--bomaos-background-color));
  color: var(--bomaos-color-primary);
}

.rebate-card__main {
  flex: 1;
  min-width: 0;
}

.rebate-card__title-row {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.rebate-card__title {
  overflow: hidden;
  color: var(--bomaos-text-color);
  font-size: 14px;
  font-weight: 600;
  line-height: 1.4;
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

.rebate-card__time {
  margin-top: 4px;
  color: var(--bomaos-text-color-2);
  font-size: 11px;
  line-height: 1.4;
  font-variant-numeric: tabular-nums;
}

.rebate-card__amount-row {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 10px;
  margin-top: 12px;
  padding: 10px 11px;
  border-radius: 10px;
  background: var(--bomaos-gray-1);
}

.amount-cell {
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;

  &--right {
    align-items: flex-end;
    text-align: right;
  }
}

.amount-label {
  color: var(--bomaos-text-color-2);
  font-size: 10px;
  line-height: 1.3;
}

.amount-value {
  display: inline-flex;
  align-items: baseline;
  color: var(--bomaos-text-color);
  font-size: 15px;
  font-variant-numeric: tabular-nums;
  font-weight: 700;
  line-height: 1.25;

  small {
    margin-left: 3px;
    color: var(--bomaos-text-color-2);
    font-size: 10px;
    font-weight: 500;
  }

  &--primary {
    color: var(--bomaos-color-primary);
    font-size: 18px;
  }

  .rebate-card.is-refunded &--primary {
    color: var(--bomaos-text-color-2);
       text-decoration: line-through;
  }
}

.rebate-card__footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-top: 10px;
  padding-top: 9px;
  border-top: 1px dashed color-mix(in srgb, var(--bomaos-text-color) 10%, transparent);
  font-size: 11px;
  line-height: 1.5;
}

.footer-label {
  flex: none;
  color: var(--bomaos-text-color-2);
}

.footer-value {
  min-width: 0;
  overflow: hidden;
  color: var(--bomaos-text-color-2);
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
  min-height: calc(100vh - 460px);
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
  color: var(--bomaos-text-color-2);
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
  color: var(--bomaos-text-color-2);
  font-size: 11px;

  &::before,
  &::after {
    content: "";
    width: 24px;
    height: 1px;
    background: var(--bomaos-gray-4);
  }
}

html.dark .rebate-card {
  --status-color: #4ade80;

  &.is-refunded {
    --status-color: #f87171;
  }
}
</style>
