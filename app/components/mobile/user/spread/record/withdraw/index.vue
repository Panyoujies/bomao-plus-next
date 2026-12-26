<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { showNotify } from 'vant';
import { formatAmount } from '~/utils/common-util';
import { pageWithdrawRecords } from '@/api/member/withdraw-record';
import type { WithdrawRecord, WithdrawRecordParam } from '@/api/member/withdraw-record/model';

const PAGE_SIZE = 10;
const dayjs = useDayjs();

const list = ref<WithdrawRecord[]>([]);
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

const isTransfer = (item: WithdrawRecord) =>
  item.withdrawType === '划转' ||
  item.summary === '积分转金币' ||
  item.summary === '积分划转';

const statusKey = (item: WithdrawRecord) => {
  if (isTransfer(item)) return 'transfer';
  if (item.status === 1) return 'success';
  if (item.status === 2) return 'failed';
  return 'pending';
};

const statusText = (item: WithdrawRecord) => {
  if (isTransfer(item)) return '划转成功';
  if (item.status === 1) return '提现成功';
  if (item.status === 2) return '提现失败';
  return '等待到账';
};

const noteText = (item: WithdrawRecord) => {
  const text = item.remark || item.summary || '';
  if (
    isTransfer(item) &&
    (text === '积分转金币' || text === '积分划转')
  ) {
    return '';
  }
  return text;
};

const query = async (pageNo: number) => {
  if (loading.value) return;
  loading.value = true;
  errorMessage.value = '';
  try {
    const params: WithdrawRecordParam = { page: pageNo, limit: PAGE_SIZE };
    const res = await pageWithdrawRecords(params);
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
              <n-skeleton text style="width: 46%; height: 15px;"/>
              <n-skeleton text style="width: 34%; height: 11px; margin-top: 7px;"/>
            </div>
            <n-skeleton text style="width: 68px; height: 18px;"/>
          </div>
          <div class="record-skeleton__strip">
            <n-skeleton text style="width: 40%; height: 12px;"/>
            <n-skeleton text style="width: 32%; height: 12px;"/>
          </div>
        </div>
      </div>

      <div v-else-if="list.length === 0" class="records-empty">
        <div class="records-empty__icon" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="34" height="34" fill="none" stroke="currentColor"
               stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
            <rect x="3" y="6" width="18" height="13" rx="2.5"/>
            <path d="M3 10h18M15 15h2"/>
          </svg>
        </div>
        <p class="records-empty__title">{{ errorMessage ? '加载失败' : '暂无划转或提现记录' }}</p>
        <p class="records-empty__desc">
          {{ errorMessage || '积分划转与提现记录会显示在这里' }}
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
              class="withdraw-card"
              :class="`is-status-${statusKey(item)}`"
          >
            <div class="withdraw-card__head">
              <span class="withdraw-card__icon" aria-hidden="true">
                <svg v-if="isTransfer(item)" viewBox="0 0 24 24" width="20" height="20" fill="none"
                     stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M4 8h14M14 4l4 4-4 4"/>
                  <path d="M20 16H6M10 12l-4 4 4 4"/>
                </svg>
                <svg v-else viewBox="0 0 24 24" width="20" height="20" fill="none"
                     stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M12 4v11M7.5 10.5 12 15l4.5-4.5"/>
                  <path d="M5 19h14"/>
                </svg>
              </span>
              <div class="withdraw-card__main">
                <div class="withdraw-card__title-row">
                  <span class="withdraw-card__title">
                    {{ isTransfer(item) ? '积分划转到金额' : '提现积分' }}
                  </span>
                  <span class="status-pill">{{ statusText(item) }}</span>
                </div>
                <div class="withdraw-card__time">{{ formatDateTime(item.createTime) }}</div>
              </div>
              <div class="withdraw-card__amount">
                {{ formatAmount(item.money) }}<small>积分</small>
              </div>
            </div>

            <div class="withdraw-card__info">
              <div class="info-cell">
                <span class="info-cell__label">
                  {{ isTransfer(item) ? '转入账户' : '收款账号' }}
                </span>
                <span class="info-cell__value">
                  {{ isTransfer(item) ? '金额账户' : (item.account || '-') }}
                </span>
                <span v-if="!isTransfer(item) && item.username" class="info-cell__sub">
                  {{ item.username }}
                </span>
              </div>
              <div class="info-cell info-cell--right">
                <span class="info-cell__label">
                  {{ isTransfer(item) ? '到账金额' : '实际到账' }}
                </span>
                <span class="info-cell__value info-cell__value--strong">
                  {{ formatAmount(isTransfer(item) ? (item.actualMoney ?? item.money) : item.actualMoney) }} 金额
                </span>
              </div>
            </div>

            <div v-if="!isTransfer(item)" class="withdraw-card__fee">
              <span>手续费</span>
              <span>{{ formatAmount(item.withdrawFee) }} 积分</span>
            </div>

            <div v-if="noteText(item)" class="withdraw-card__note">
              <span class="note-label">说明</span>
              <span class="note-value">{{ noteText(item) }}</span>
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

.withdraw-card,
.record-skeleton {
  padding: 14px;
  border: var(--bomaos-border-color);
  border-radius: 14px;
  background: var(--bomaos-background-color);
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.03);
}

.withdraw-card {
  --status-color: #18a058;
  --status-soft: color-mix(in srgb, var(--status-color) 12%, transparent);

  &.is-status-transfer {
    --status-color: var(--bomaos-color-primary);
  }

  &.is-status-pending {
    --status-color: #d97706;
  }

  &.is-status-failed {
    --status-color: #d03050;
  }
}

.withdraw-card__head {
  display: flex;
  align-items: center;
  gap: 10px;
}

.withdraw-card__icon {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 42px;
  height: 42px;
  border: 1px solid color-mix(in srgb, var(--status-color) 20%, transparent);
  border-radius: 12px;
  background: color-mix(in srgb, var(--status-color) 11%, var(--bomaos-background-color));
  color: var(--status-color);
}

.withdraw-card__main {
  flex: 1;
  min-width: 0;
}

.withdraw-card__title-row {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.withdraw-card__title {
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

.withdraw-card__time {
  margin-top: 4px;
  color: var(--bomaos-text-color-2);
  font-size: 11px;
  line-height: 1.4;
  font-variant-numeric: tabular-nums;
}

.withdraw-card__amount {
  display: inline-flex;
  flex: none;
  align-items: baseline;
  color: var(--status-color);
  font-size: 18px;
  font-variant-numeric: tabular-nums;
  font-weight: 700;
  line-height: 1.2;
  white-space: nowrap;

  small {
    margin-left: 3px;
    font-size: 10px;
    font-weight: 500;
  }
}

.withdraw-card__info {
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
  flex: 1;
  flex-direction: column;
  gap: 3px;
  min-width: 0;

  &--right {
    flex: 0 0 auto;
    align-items: flex-end;
    max-width: 48%;
    text-align: right;
  }
}

.info-cell__label {
  color: var(--bomaos-text-color-2);
  font-size: 10px;
  line-height: 1.3;
}

.info-cell__value {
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
    font-variant-numeric: tabular-nums;
    font-weight: 600;
  }
}

.info-cell__sub {
  overflow: hidden;
  max-width: 100%;
  color: var(--bomaos-text-color-2);
  font-size: 10px;
  line-height: 1.35;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.withdraw-card__fee,
.withdraw-card__note {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-top: 10px;
  padding-top: 9px;
  border-top: 1px dashed color-mix(in srgb, var(--bomaos-text-color) 10%, transparent);
  color: var(--bomaos-text-color-2);
  font-size: 11px;
  line-height: 1.5;
}

.withdraw-card__note {
  justify-content: flex-start;
  align-items: flex-start;
}

.note-label {
  flex: none;
}

.note-value {
  min-width: 0;
  color: var(--bomaos-text-color-2);
  overflow-wrap: anywhere;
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

html.dark .withdraw-card {
  --status-color: #4ade80;

  &.is-status-transfer {
    --status-color: var(--bomaos-color-primary);
  }

  &.is-status-pending {
    --status-color: #fbbf24;
  }

  &.is-status-failed {
    --status-color: #f87171;
  }
}
</style>
