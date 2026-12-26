<script setup lang="ts">
import { computed, reactive, ref } from 'vue';
import { showNotify } from 'vant';
import {
  applyResellerWithdraw,
  getResellerFinance,
  getResellerLedger,
  getResellerWithdraws
} from '~/api/reseller';
import type {
  ResellerFinanceSummary,
  ResellerLedgerEntry,
  ResellerProfileSnapshot,
  ResellerWithdrawRequest
} from '~/api/reseller/model';
import {
  formatResellerMoney,
  formatResellerTime,
  resellerLedgerStatusMap,
  resellerLedgerTypeMap,
  resellerWithdrawStatusMap
} from '~/utils/reseller';

const props = defineProps<{
  snapshot: ResellerProfileSnapshot | null;
}>();

const emit = defineEmits<{
  (e: 'refresh'): void;
}>();

const active = computed(() => props.snapshot?.profile?.status === 'active');
const settlementFrozen = computed(
  () => props.snapshot?.profile?.settlementStatus === 'frozen'
);

const loading = ref(false);
const finance = ref<ResellerFinanceSummary | null>(null);
const ledger = ref<ResellerLedgerEntry[]>([]);
const ledgerTotal = ref(0);
const ledgerPage = ref(1);
const ledgerLimit = ref(8);
const ledgerLoadingMore = ref(false);
const withdraws = ref<ResellerWithdrawRequest[]>([]);
const withdrawTotal = ref(0);
const withdrawPage = ref(1);
const withdrawLimit = ref(8);
const withdrawLoadingMore = ref(false);
const submitting = ref(false);
const recordTab = ref<'ledger' | 'withdraw'>('ledger');
const recordTabsRef = ref<HTMLElement | null>(null);
const recordTabsIndicatorRef = ref<HTMLElement | null>(null);
const { ready: recordTabsIndicatorReady } = useJellyIndicator(
    recordTabsRef,
    recordTabsIndicatorRef,
    () => (recordTab.value === 'withdraw' ? 1 : 0),
    { buttonSelector: '.finance-record-tab' }
);

const form = reactive({
  amount: '',
  channel: 'alipay',
  account: ''
});

const channelOptions = [
  { label: '支付宝', value: 'alipay' },
  { label: 'USDT', value: 'usdt' },
  { label: '银行卡', value: 'bank' }
];

const accountPlaceholder = computed(() => {
  if (form.channel === 'usdt') return '请输入 USDT 收款地址';
  if (form.channel === 'bank') return '请输入银行卡号及开户信息';
  return '请输入支付宝账号';
});

const withdrawEnabled = computed(
  () =>
    active.value &&
    !settlementFrozen.value &&
    (finance.value?.withdrawEnabled ??
      Number(finance.value?.availableAmount || 0) > 0)
);

const hasMoreLedger = computed(() => ledger.value.length < ledgerTotal.value);
const hasMoreWithdraw = computed(() => withdraws.value.length < withdrawTotal.value);

let financeSeq = 0;
let ledgerSeq = 0;
let withdrawSeq = 0;

const loadFinance = async () => {
  if (!active.value) return;
  const seq = ++financeSeq;
  try {
    const data = await getResellerFinance();
    if (seq === financeSeq) {
      finance.value = data.finance;
    }
  } catch (error: any) {
    if (seq === financeSeq) {
      showNotify({ type: 'warning', message: error?.message || '财务数据加载失败' });
    }
  }
};

const loadLedger = async (append = false) => {
  const seq = ++ledgerSeq;
  const targetPage = append ? ledgerPage.value + 1 : 1;
  if (append) {
    ledgerLoadingMore.value = true;
  }
  try {
    const data = await getResellerLedger({
      page: targetPage,
      limit: ledgerLimit.value
    });
    if (seq !== ledgerSeq) return;
    const list = data.list || [];
    if (append) {
      const existing = new Set(ledger.value.map((item) => item.id));
      ledger.value = [...ledger.value, ...list.filter((item) => !existing.has(item.id))];
    } else {
      ledger.value = list;
    }
    ledgerTotal.value = data.count || 0;
    ledgerPage.value = targetPage;
  } catch (error: any) {
    if (seq === ledgerSeq) {
      showNotify({ type: 'warning', message: error?.message || '流水加载失败' });
    }
  } finally {
    if (seq === ledgerSeq) {
      ledgerLoadingMore.value = false;
    }
  }
};

const loadWithdraws = async (append = false) => {
  const seq = ++withdrawSeq;
  const targetPage = append ? withdrawPage.value + 1 : 1;
  if (append) {
    withdrawLoadingMore.value = true;
  }
  try {
    const data = await getResellerWithdraws({
      page: targetPage,
      limit: withdrawLimit.value
    });
    if (seq !== withdrawSeq) return;
    const list = data.list || [];
    if (append) {
      const existing = new Set(withdraws.value.map((item) => item.id));
      withdraws.value = [...withdraws.value, ...list.filter((item) => !existing.has(item.id))];
    } else {
      withdraws.value = list;
    }
    withdrawTotal.value = data.count || 0;
    withdrawPage.value = targetPage;
  } catch (error: any) {
    if (seq === withdrawSeq) {
      showNotify({ type: 'warning', message: error?.message || '提现记录加载失败' });
    }
  } finally {
    if (seq === withdrawSeq) {
      withdrawLoadingMore.value = false;
    }
  }
};

const submit = async () => {
  if (!withdrawEnabled.value || submitting.value) return;
  const amount = Number(form.amount || 0);
  if (!Number.isFinite(amount) || amount <= 0) {
    showNotify({ type: 'warning', message: '请输入提现金额' });
    return;
  }
  if (amount > Number(finance.value?.availableAmount || 0)) {
    showNotify({ type: 'warning', message: '提现金额超过可用余额' });
    return;
  }
  if (!form.account.trim()) {
    showNotify({ type: 'warning', message: '请输入收款账户' });
    return;
  }
  submitting.value = true;
  showNotify({ type: 'primary', message: '正在提交提现申请...' });
  try {
    await applyResellerWithdraw({
      amount,
      channel: form.channel,
      account: form.account.trim()
    });
    showNotify({ type: 'success', message: '提现申请已提交' });
    form.amount = '';
    form.account = '';
    await Promise.all([loadFinance(), loadWithdraws(), loadLedger()]);
    emit('refresh');
  } catch (error: any) {
    showNotify({ type: 'warning', message: error?.message || '提现申请失败' });
  } finally {
    submitting.value = false;
  }
};

const fillAll = () => {
  if (!withdrawEnabled.value) return;
  form.amount = formatResellerMoney(finance.value?.availableAmount);
};

const [financeFetch, ledgerFetch, withdrawFetch] = await Promise.all([
  useAsyncData(
    'reseller-finance-summary',
    async (): Promise<ResellerFinanceSummary | null> => {
      if (!active.value) return null;
      try {
        const data = await getResellerFinance();
        return data.finance;
      } catch (error: any) {
        if (process.client) {
          showNotify({ type: 'warning', message: error?.message || '财务数据加载失败' });
        }
        return null;
      }
    },
    { default: () => null }
  ),
  useAsyncData(
    'reseller-ledger',
    async () => {
      if (!active.value) return null;
      try {
        return await getResellerLedger({
          page: ledgerPage.value,
          limit: ledgerLimit.value
        });
      } catch (error: any) {
        if (process.client) {
          showNotify({ type: 'warning', message: error?.message || '流水加载失败' });
        }
        return null;
      }
    },
    { default: () => null }
  ),
  useAsyncData(
    'reseller-withdraws',
    async () => {
      if (!active.value) return null;
      try {
        return await getResellerWithdraws({
          page: withdrawPage.value,
          limit: withdrawLimit.value
        });
      } catch (error: any) {
        if (process.client) {
          showNotify({ type: 'warning', message: error?.message || '提现记录加载失败' });
        }
        return null;
      }
    },
    { default: () => null }
  )
]);

if (financeFetch.data.value) {
  finance.value = financeFetch.data.value;
}
if (ledgerFetch.data.value) {
  ledger.value = ledgerFetch.data.value.list || [];
  ledgerTotal.value = ledgerFetch.data.value.count || 0;
}
if (withdrawFetch.data.value) {
  withdraws.value = withdrawFetch.data.value.list || [];
  withdrawTotal.value = withdrawFetch.data.value.count || 0;
}

const busy = computed(
  () =>
    loading.value ||
    financeFetch.pending.value ||
    ledgerFetch.pending.value ||
    withdrawFetch.pending.value
);

const ledgerStatusTone = (status?: string) => {
  if (status === 'available' || status === 'withdrawn') return 'success';
  if (status === 'pending_confirm' || status === 'locked') return 'warning';
  if (status === 'canceled') return 'muted';
  return 'info';
};

const withdrawTone = (status?: string) => {
  if (status === 'paid') return 'success';
  if (status === 'pending') return 'warning';
  if (status === 'rejected') return 'error';
  return 'muted';
};

const withdrawStatusLabel = (status?: string) =>
  resellerWithdrawStatusMap[status || '']?.label || status || '-';

const channelLabel = (channel?: string) =>
  channelOptions.find((item) => item.value === channel)?.label || channel || '-';
</script>

<template>
  <div class="reseller-finance">
    <section v-if="!active" class="reseller-warning-card">
      分销商身份启用后才能查看财务与申请提现。
    </section>
    <section v-if="active && settlementFrozen" class="reseller-danger-card">
      你的分销结算已冻结，暂不能申请提现。如有疑问请联系平台。
    </section>

    <n-spin :show="busy">
      <div class="reseller-finance__body">
        <section class="finance-hero">
          <svg class="finance-hero__watermark" viewBox="0 0 120 120" fill="none" aria-hidden="true">
            <circle cx="60" cy="60" r="46" stroke="currentColor" stroke-width="10"/>
            <path d="M60 34v52M42 60h36" stroke="currentColor" stroke-width="10" stroke-linecap="round"/>
          </svg>
          <div class="finance-hero__top">
            <span class="finance-hero__eyebrow">可提现余额</span>
            <span class="finance-hero__badge">{{ settlementFrozen ? '结算冻结' : '正常结算' }}</span>
          </div>
          <div class="finance-hero__amount">
            <span>¥</span>{{ formatResellerMoney(finance?.availableAmount) }}
          </div>
          <div class="finance-hero__meta">
            <span>待处理提现 {{ finance?.pendingWithdrawCount ?? 0 }} 笔</span>
            <span>¥{{ formatResellerMoney(finance?.pendingWithdrawAmount) }}</span>
          </div>
        </section>

        <section class="finance-metrics">
          <div class="finance-metric">
            <span>提现锁定</span>
            <strong>¥{{ formatResellerMoney(finance?.lockedAmount) }}</strong>
          </div>
          <div class="finance-metric">
            <span>累计利润</span>
            <strong>¥{{ formatResellerMoney(finance?.totalProfit) }}</strong>
          </div>
          <div class="finance-metric">
            <span>累计提现</span>
            <strong>¥{{ formatResellerMoney(finance?.totalWithdrawn) }}</strong>
          </div>
        </section>

        <section class="finance-card">
          <div class="finance-card__title">
            <span class="finance-card__bar"/>
            <span>申请提现</span>
          </div>

          <div class="finance-field">
            <div class="finance-field__head">
              <label class="finance-field__label">提现金额</label>
              <button
                  type="button"
                  class="finance-all-btn"
                  :disabled="!withdrawEnabled"
                  @click="fillAll"
              >
                全部提现
              </button>
            </div>
            <van-field
                v-model="form.amount"
                class="bomaos-vant-field"
                :border="false"
                type="number"
                inputmode="decimal"
                :disabled="!withdrawEnabled"
                placeholder="请输入提现金额"
            >
              <template #left-icon>¥</template>
            </van-field>
          </div>

          <div class="finance-field">
            <label class="finance-field__label">提现方式</label>
            <div class="finance-channel-list">
              <button
                  v-for="option in channelOptions"
                  :key="option.value"
                  type="button"
                  class="finance-channel-btn"
                  :class="{ active: form.channel === option.value }"
                  :disabled="!withdrawEnabled"
                  @click="form.channel = option.value"
              >
                {{ option.label }}
              </button>
            </div>
          </div>

          <div class="finance-field">
            <label class="finance-field__label">收款账户</label>
            <van-field
                v-model="form.account"
                class="bomaos-vant-field"
                :border="false"
                clearable
                :disabled="!withdrawEnabled"
                :placeholder="accountPlaceholder"
            />
          </div>

          <div class="finance-tip">
            可提现余额：¥{{ formatResellerMoney(finance?.availableAmount) }}，提现申请提交后由平台审核打款。
          </div>

          <button
              type="button"
              class="finance-submit-btn"
              :disabled="!withdrawEnabled || submitting"
              @click="submit"
          >
            {{ submitting ? '提交中...' : '提交提现申请' }}
          </button>
        </section>

        <section class="finance-card">
          <div
              ref="recordTabsRef"
              class="finance-record-tabs"
              :class="{ 'is-jelly-ready': recordTabsIndicatorReady }"
          >
            <span ref="recordTabsIndicatorRef" class="finance-record-tabs__indicator" aria-hidden="true"/>
            <button
                type="button"
                class="finance-record-tab"
                :class="{ active: recordTab === 'ledger' }"
                @click="recordTab = 'ledger'"
            >
              资金流水
            </button>
            <button
                type="button"
                class="finance-record-tab"
                :class="{ active: recordTab === 'withdraw' }"
                @click="recordTab = 'withdraw'"
            >
              提现记录
            </button>
          </div>

          <div :key="recordTab" class="bomaos-tab-panel">
            <template v-if="recordTab === 'ledger'">
            <div v-if="!ledger.length" class="finance-empty">暂无资金流水</div>
            <div v-else class="finance-record-list">
              <div v-for="entry in ledger" :key="entry.id" class="finance-record-item">
                <div class="finance-record-item__main">
                  <div class="finance-record-item__title">
                    {{ resellerLedgerTypeMap[entry.type || ''] || entry.type || '-' }}
                    <span class="finance-pill" :class="'is-' + ledgerStatusTone(entry.status)">
                      {{ resellerLedgerStatusMap[entry.status || ''] || entry.status || '-' }}
                    </span>
                  </div>
                  <div class="finance-record-item__sub">
                    <span v-if="entry.orderId">订单 {{ entry.orderId }}</span>
                    <span v-if="entry.remark">{{ entry.remark }}</span>
                  </div>
                  <div class="finance-record-item__time">{{ formatResellerTime(entry.createTime) }}</div>
                </div>
                <strong
                    class="finance-record-item__amount"
                    :class="Number(entry.amount) < 0 ? 'is-negative' : 'is-positive'"
                >
                  ¥{{ formatResellerMoney(entry.amount) }}
                </strong>
              </div>
            </div>
            <button
                v-if="hasMoreLedger"
                type="button"
                class="finance-load-more"
                :disabled="ledgerLoadingMore"
                @click="loadLedger(true)"
            >
              {{ ledgerLoadingMore ? '加载中...' : '加载更多' }}
            </button>
          </template>

          <template v-else>
            <div v-if="!withdraws.length" class="finance-empty">暂无提现记录</div>
            <div v-else class="finance-record-list">
              <div v-for="entry in withdraws" :key="entry.id" class="finance-record-item">
                <div class="finance-record-item__main">
                  <div class="finance-record-item__title">
                    {{ channelLabel(entry.channel) }}
                    <span class="finance-pill" :class="'is-' + withdrawTone(entry.status)">
                      {{ withdrawStatusLabel(entry.status) }}
                    </span>
                  </div>
                  <div class="finance-record-item__sub">
                    <span>{{ entry.account || '-' }}</span>
                    <span v-if="entry.rejectReason" class="is-reject">原因：{{ entry.rejectReason }}</span>
                  </div>
                  <div class="finance-record-item__time">
                    申请于 {{ formatResellerTime(entry.createTime) }}
                    <template v-if="entry.processedAt"> · 处理于 {{ formatResellerTime(entry.processedAt) }}</template>
                  </div>
                </div>
                <strong class="finance-record-item__amount">
                  ¥{{ formatResellerMoney(entry.amount) }}
                </strong>
              </div>
            </div>
            <button
                v-if="hasMoreWithdraw"
                type="button"
                class="finance-load-more"
                :disabled="withdrawLoadingMore"
                @click="loadWithdraws(true)"
            >
              {{ withdrawLoadingMore ? '加载中...' : '加载更多' }}
            </button>
            </template>
          </div>
        </section>
      </div>
    </n-spin>
  </div>
</template>

<style scoped lang="less">
.reseller-finance {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.reseller-warning-card,
.reseller-danger-card {
  padding: 11px 13px;
  border-radius: 12px;
  font-size: 12px;
  line-height: 1.6;
}

.reseller-warning-card {
  border: 1px solid color-mix(in srgb, #f0a020 32%, transparent);
  background: color-mix(in srgb, #f0a020 8%, var(--bomaos-background-color));
  color: #b87600;
}

.reseller-danger-card {
  border: 1px solid rgba(255, 77, 79, 0.28);
  background: color-mix(in srgb, #d03050 6%, var(--bomaos-background-color));
  color: #d03050;
}

.reseller-finance__body {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.finance-hero {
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
    top: -64px;
    right: -42px;
    width: 158px;
    height: 158px;
    border-radius: 50%;
    background: rgba(255, 255, 255, 0.1);
    pointer-events: none;
  }
}

.finance-hero__watermark {
  position: absolute;
  right: -12px;
  bottom: -22px;
  width: 118px;
  height: 118px;
  color: #fff;
  opacity: 0.12;
  pointer-events: none;
}

.finance-hero__top {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.finance-hero__eyebrow {
  color: rgba(255, 255, 255, 0.86);
  font-size: 12px;
  font-weight: 500;
}

.finance-hero__badge {
  padding: 3px 8px;
  border-radius: 999px;
  background: rgba(0, 0, 0, 0.16);
  color: rgba(255, 255, 255, 0.92);
  font-size: 10px;
  line-height: 1.4;
}

.finance-hero__amount {
  position: relative;
  z-index: 1;
  margin-top: 11px;
  font-size: 31px;
  font-variant-numeric: tabular-nums;
  font-weight: 700;
  line-height: 1.15;

  span {
    margin-right: 2px;
    font-size: 17px;
    font-weight: 600;
  }
}

.finance-hero__meta {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-top: 12px;
  padding-top: 10px;
  border-top: 1px solid rgba(255, 255, 255, 0.18);
  color: rgba(255, 255, 255, 0.82);
  font-size: 11px;
  font-variant-numeric: tabular-nums;
}

.finance-metrics {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
}

.finance-metric {
  display: flex;
  flex-direction: column;
  gap: 4px;
  box-sizing: border-box;
  padding: 10px;
  border: var(--bomaos-border-color);
  border-radius: 14px;
  background: var(--bomaos-background-color);
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.03);

  span {
    color: var(--bomaos-text-color-2);
    font-size: 10px;
    line-height: 1.4;
  }

  strong {
    color: var(--bomaos-color-dark);
    font-size: 13px;
    font-variant-numeric: tabular-nums;
    font-weight: 700;
    line-height: 1.3;
    overflow-wrap: anywhere;
  }
}

.finance-card {
  box-sizing: border-box;
  padding: 14px;
  border: var(--bomaos-border-color);
  border-radius: 16px;
  background: var(--bomaos-background-color);
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.03);
}

.finance-card__title {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 12px;
  color: var(--bomaos-color-dark);
  font-size: 14px;
  font-weight: 600;
}

.finance-card__bar {
  width: 3px;
  height: 14px;
  border-radius: 999px;
  background: var(--bomaos-color-primary);
}

.finance-field + .finance-field {
  margin-top: 12px;
}

.finance-field__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.finance-field__label {
  display: block;
  margin-bottom: 6px;
  color: var(--bomaos-text-color);
  font-size: 12px;
  font-weight: 600;
  line-height: 1.4;
}

.finance-all-btn {
  margin-bottom: 6px;
  padding: 2px 0;
  border: 0;
  background: transparent;
  color: var(--bomaos-color-primary);
  font-family: inherit;
  font-size: 11px;
  cursor: pointer;

  &:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }
}

.finance-channel-list {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 7px;
}

.finance-channel-btn {
  height: 38px;
  border: 1px solid var(--bomaos-gray-4);
  border-radius: 11px;
  background: var(--bomaos-gray-1);
  color: var(--bomaos-text-color-2);
  font-family: inherit;
  font-size: 12px;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;

  &.active {
    border-color: var(--bomaos-color-primary);
    background: var(--bomaos-color-2);
    color: var(--bomaos-color-primary);
    font-weight: 600;
  }

  &:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }
}

.finance-tip {
  margin-top: 10px;
  color: var(--bomaos-text-color-3);
  font-size: 11px;
  line-height: 1.55;
}

.finance-submit-btn {
  width: 100%;
  height: 42px;
  margin-top: 12px;
  border: 0;
  border-radius: 999px;
  background: var(--bomaos-color-primary);
  box-shadow: 0 5px 14px color-mix(in srgb, var(--bomaos-color-primary) 26%, transparent);
  color: #fff;
  font-family: inherit;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;

  &:disabled {
    box-shadow: none;
    cursor: not-allowed;
    opacity: 0.55;
  }
}

.finance-record-tabs {
  position: relative;
  isolation: isolate;
  display: flex;
  gap: 4px;
  margin-bottom: 11px;
  padding: 3px;
  border-radius: 12px;
  background: var(--bomaos-gray-1);
}

.finance-record-tabs__indicator {
  position: absolute;
  top: 0;
  left: 0;
  z-index: 0;
  border-radius: 9px;
  background: var(--bomaos-background-color);
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.05);
  opacity: 0;
  pointer-events: none;
  will-change: transform;
}

.finance-record-tabs.is-jelly-ready .finance-record-tabs__indicator {
  opacity: 1;
}

.finance-record-tab {
  position: relative;
  z-index: 1;
  flex: 1;
  height: 34px;
  border: 0;
  border-radius: 9px;
  background: transparent;
  color: var(--bomaos-text-color-2);
  font-family: inherit;
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
  transition:
    background-color 0.2s ease,
    color 0.2s ease,
    box-shadow 0.2s ease,
    transform 0.15s ease;

  &:active {
    transform: scale(0.97);
  }

  &.active {
    background: var(--bomaos-background-color);
    color: var(--bomaos-color-primary);
    font-weight: 600;
    box-shadow: 0 2px 6px rgba(0, 0, 0, 0.05);
  }
}

.finance-record-tabs.is-jelly-ready .finance-record-tab.active {
  background: transparent;
  box-shadow: none;
}

.finance-empty {
  padding: 24px 0 16px;
  color: var(--bomaos-text-color-3);
  font-size: 12px;
  text-align: center;
}

.finance-record-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.finance-record-item {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
  padding: 10px 11px;
  border-radius: 12px;
  background: var(--bomaos-gray-1);
}

.finance-record-item__main {
  min-width: 0;
}

.finance-record-item__title {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 5px;
  color: var(--bomaos-text-color);
  font-size: 13px;
  font-weight: 600;
  line-height: 1.4;
}

.finance-pill {
  padding: 1px 6px;
  border-radius: 999px;
  background: var(--bomaos-gray-2);
  color: var(--bomaos-text-color-2);
  font-size: 10px;
  font-weight: 400;
  line-height: 1.5;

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

.finance-record-item__sub {
  display: flex;
  flex-direction: column;
  gap: 2px;
  margin-top: 4px;
  color: var(--bomaos-text-color-2);
  font-size: 11px;
  line-height: 1.45;
  overflow-wrap: anywhere;

  .is-reject {
    color: #d03050;
  }
}

.finance-record-item__time {
  margin-top: 4px;
  color: var(--bomaos-text-color-3);
  font-size: 10px;
  line-height: 1.4;
}

.finance-record-item__amount {
  flex: none;
  color: var(--bomaos-color-dark);
  font-size: 14px;
  font-variant-numeric: tabular-nums;
  font-weight: 700;
  line-height: 1.4;

  &.is-positive {
    color: #18a058;
  }

  &.is-negative {
    color: #d03050;
  }
}

.finance-load-more {
  display: block;
  width: 100%;
  height: 38px;
  margin-top: 10px;
  border: var(--bomaos-border-color);
  border-radius: 999px;
  background: var(--bomaos-background-color);
  color: var(--bomaos-text-color-2);
  font-family: inherit;
  font-size: 12px;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;

  &:disabled {
    opacity: 0.6;
  }
}
</style>
