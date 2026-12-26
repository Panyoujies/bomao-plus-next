<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { showNotify } from 'vant';
import { formatAmount } from '~/utils/common-util';
import { pageMembers } from '~/api/member/member';
import type { MemberInvite, MemberParam } from '~/api/member/member/model';

const PAGE_SIZE = 10;
const dayjs = useDayjs();

const list = ref<MemberInvite[]>([]);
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
    const params: MemberParam = { page: pageNo, limit: PAGE_SIZE };
    const res = await pageMembers(params);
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
              <n-skeleton text style="width: 64%; height: 15px;"/>
              <n-skeleton text style="width: 42%; height: 11px; margin-top: 7px;"/>
            </div>
          </div>
          <div class="record-skeleton__strip">
            <n-skeleton text style="width: 34%; height: 12px;"/>
            <n-skeleton text style="width: 40%; height: 12px;"/>
          </div>
        </div>
      </div>

      <div v-else-if="list.length === 0" class="records-empty">
        <div class="records-empty__icon" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="34" height="34" fill="none" stroke="currentColor"
               stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
            <circle cx="9" cy="8" r="3.5"/>
            <path d="M3 20a6 6 0 0 1 12 0"/>
            <path d="M18 8v6M15 11h6"/>
          </svg>
        </div>
        <p class="records-empty__title">{{ errorMessage ? '加载失败' : '暂无邀请用户' }}</p>
        <p class="records-empty__desc">
          {{ errorMessage || '邀请好友注册并下单后，记录会显示在这里' }}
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
              class="invite-card"
          >
            <div class="invite-card__head">
              <span class="invite-card__icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor"
                     stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
                  <circle cx="10" cy="8" r="3.5"/>
                  <path d="M4 20a6 6 0 0 1 12 0"/>
                  <path d="M19 8v6M16 11h6"/>
                </svg>
              </span>
              <div class="invite-card__main">
                <div class="invite-card__title">{{ item.email || '未绑定邮箱' }}</div>
                <div class="invite-card__time">{{ formatDateTime(item.createTime) }} 邀请</div>
              </div>
            </div>

            <div class="invite-card__summary">
              <div class="summary-cell">
                <span class="summary-label">邀请订单</span>
                <strong class="summary-value">{{ item.totalOrders ?? 0 }} <small>单</small></strong>
              </div>
              <div class="summary-cell summary-cell--right">
                <span class="summary-label">累计返利</span>
                <strong class="summary-value summary-value--primary">
                  +{{ formatAmount(item.totalRebateAmount) }} <small>砖石</small>
                </strong>
              </div>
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

.invite-card,
.record-skeleton {
  padding: 14px;
  border: var(--bomaos-border-color);
  border-radius: 14px;
  background: var(--bomaos-background-color);
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.03);
}

.invite-card__head {
  display: flex;
  align-items: center;
  gap: 10px;
}

.invite-card__icon {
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

.invite-card__main {
  flex: 1;
  min-width: 0;
}

.invite-card__title {
  overflow: hidden;
  color: var(--bomaos-text-color);
  font-size: 14px;
  font-weight: 600;
  line-height: 1.4;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.invite-card__time {
  margin-top: 4px;
  color: var(--bomaos-text-color-2);
  font-size: 11px;
  line-height: 1.4;
  font-variant-numeric: tabular-nums;
}

.invite-card__summary {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-top: 12px;
  padding: 9px 10px;
  border-radius: 10px;
  background: var(--bomaos-gray-1);
}

.summary-cell {
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;

  &--right {
    align-items: flex-end;
    text-align: right;
  }
}

.summary-label {
  color: var(--bomaos-text-color-2);
  font-size: 10px;
  line-height: 1.3;
}

.summary-value {
  color: var(--bomaos-text-color);
  font-size: 14px;
  font-variant-numeric: tabular-nums;
  font-weight: 600;
  line-height: 1.35;

  small {
    color: var(--bomaos-text-color-2);
    font-size: 10px;
    font-weight: 500;
  }

  &--primary {
    color: var(--bomaos-color-primary);
  }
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
</style>
