<script setup lang="ts">
import { listPayConfigs } from '~/api/settings/pay-config';
import type { PayConfig } from '~/api/settings/pay-config/model';
import { listAgentPackages } from '~/api/marketing/agent-package';
import type { AgentPackage } from '~/api/marketing/agent-package/model';
import { createAgentOrder } from '~/api/income/agent-orders';
import type { AgentOrders } from '~/api/income/agent-orders/model';
import type { PaymentResult } from '~/api/income/orders/model';
import { useMemberStore } from '~/store/useMemberStore';
import { useBalanceRechargePrompt } from '~/composables/useBalanceRechargePrompt';
import { isInsufficientBalanceError } from '~/utils/balance-payment';
import { formatAmount, getNameAndColor, getPaymentName } from '~/utils/common-util';

const memberStore = useMemberStore();
const { $isMobile, $isDesktop, $isTablet } = useNuxtApp();
const { promptRecharge } = useBalanceRechargePrompt();

const agentPackageList = ref<AgentPackage[]>([]);
const agentPackageActiveType = ref<number>(0);
const paymentList = ref<PayConfig[]>([]);
const paymentActiveType = ref<number>(0);
const agentPackage = ref<AgentPackage>({});

/**
 * 订单提交字段
 */
const { form } = useFormData<AgentOrders>({
  agentId: undefined,
  paymentType: '',
  transactionType: 1
});

await useAsyncData('read_agent_package', async () => {
  try {
    return await listAgentPackages();
  } catch (error) {
    console.error(error);
    return [] as AgentPackage[];
  }
}).then((d) => {
  const list = Array.isArray(d.data.value)
    ? (d.data.value as AgentPackage[])
    : [];
  agentPackageList.value = list;
  if (list.length > 0) {
    const first = list[0] as AgentPackage;
    agentPackage.value = first;
    agentPackageActiveType.value = first.agentId as number;
    form.agentId = first.agentId;
  } else {
    agentPackage.value = {};
    agentPackageActiveType.value = 0;
    form.agentId = undefined;
  }
});

/**
 * 获取支付渠道列表
 */
await useAsyncData('read_pay_config', async () => {
  try {
    return await listPayConfigs();
  } catch (error) {
    console.error(error);
    return [] as PayConfig[];
  }
}).then((d) => {
  const configs = Array.isArray(d.data.value)
    ? (d.data.value as PayConfig[])
    : [];
  paymentList.value = configs.filter((config) => {
    // 先判断是否开启会员支付
    if (config.isMember === 1) {
      // 根据设备类型进一步过滤
      if ($isMobile() || $isTablet()) {
        return config.isMobile === 1; // 过滤支持移动端的配置
      } else if ($isDesktop()) {
        return config.isDesktop === 1; // 过滤支持电脑端的配置
      }
    }
    return false; // 如果设备类型不明确，不显示任何配置
  });
});

const isRenewal = computed(() => Number(memberStore.info?.isAgent) === 1);
const submitLabel = computed(() => (isRenewal.value ? '立即续费' : '立即开通'));
const selectedPrice = computed(() => formatAmount(agentPackage.value?.price));
const selectedCycleDays = computed(() =>
  Number(agentPackage.value?.billingCycleDays || 0)
);

const formatCompactAmount = (value?: number | string | null) => {
  const num = Number(value ?? 0);
  if (!Number.isFinite(num)) {
    return '0';
  }
  return String(Number(num.toFixed(2)));
};

const getPaymentMeta = (item: PayConfig) => {
  const driver = String(item.driver || '');
  const meta = driver ? getNameAndColor(driver) : undefined;
  return {
    name: getPaymentName(driver, item.name, '支付方式'),
    color: meta?.color || 'var(--bomaos-color-primary)',
    icon: meta?.icon || ''
  };
};

const packageSaving = (item: AgentPackage) => {
  const price = Number(item.price ?? 0);
  const cost = Number(item.costPrice ?? 0);
  return Number.isFinite(price) && Number.isFinite(cost) && cost > price
    ? cost - price
    : 0;
};

/**
 * 切换套餐
 */
const onSwitchAgentPackage = (value: AgentPackage) => {
  agentPackage.value = value;
  agentPackageActiveType.value = value.agentId as number;
  form.agentId = value.agentId;
};

/**
 * 切换支付方式
 */
const onSwitchPayment = (value: PayConfig) => {
  paymentActiveType.value = value.id as number;
  form.paymentType = value.driver as string;
};

const onSelectAgentPackage = (value: string | number | boolean) => {
  const selected = agentPackageList.value.find(
    (item) => item.agentId === Number(value)
  );
  if (selected) {
    onSwitchAgentPackage(selected);
  }
};

const onSelectPayment = (value: string | number | boolean) => {
  const selected = paymentList.value.find(
    (item) => item.id === Number(value)
  );
  if (selected) {
    onSwitchPayment(selected);
  }
};

/**
 * 提交按钮加载
 */
const submitLoading = ref<boolean>(false);

const showSubmitDialog = ref<boolean>(false);
const paymentResult = ref<PaymentResult>({});

/**
 * 提交订单，并且支付
 */
const onSubmit = () => {
  if (submitLoading.value) return;
  if (!form.paymentType) {
    showNotify({ type: 'warning', message: '请选择支付方式' });
    return;
  }
  submitLoading.value = true;
  showLoadingToast({
    duration: 0,
    forbidClick: true,
    message: '正在创建订单...'
  });
  const paymentType = form.paymentType;
  createAgentOrder(form)
    .then((d) => {
      closeToast();
      submitLoading.value = false;
      switch (d.paymentType) {
        case 'balance':
          memberStore.fetchMemberInfo().finally(() => {
            showNotify({ type: 'success', message: '使用金额支付成功！' });
          });
          break;
        default:
          showNotify({ type: 'success', message: '订单创建完成、正在前往支付' });
          setTimeout(() => {
            const selected = paymentList.value.find((item) => String(item.driver ?? '') === String(d.paymentType ?? ''));
            showSubmitDialog.value = true;
            paymentResult.value = {
              ...d,
              paymentName: d.paymentName || selected?.name || undefined
            };
          }, 1000);
          break;
      }
    })
    .catch((error) => {
      closeToast();
      submitLoading.value = false;
      if (paymentType === 'balance' && isInsufficientBalanceError(error)) {
        memberStore.fetchMemberInfo().catch(() => undefined);
        promptRecharge();
        return;
      }
      showNotify({ type: 'warning', message: error?.message || '创建订单失败' });
    });
};

const showOpenConfirm = ref<boolean>(false);

const onOpenConfirm = () => {
  if (submitLoading.value) return;
  if (!agentPackageList.value.length) {
    showNotify({ type: 'warning', message: '暂无可开通的会员套餐' });
    return;
  }
  showOpenConfirm.value = true;
};
</script>

<template>
  <section class="member-purchase-card">
    <div class="member-purchase-head">
      <div>
        <h2 class="member-purchase-head__title">开通会员</h2>
        <p class="member-purchase-head__desc">选择套餐与支付方式，立即解锁专属权益</p>
      </div>
    </div>

    <div class="agent-form">
      <div class="agent-field">
        <div class="agent-field-head">
          <div class="agent-field-label">
            <span class="agent-field-step">1</span>
            <span>选择套餐</span>
          </div>
          <span v-if="selectedCycleDays > 0" class="agent-field-tip">
            当前套餐有效期 {{ selectedCycleDays }} 天
          </span>
        </div>
        <van-radio-group
            v-if="agentPackageList.length > 0"
            v-model="agentPackageActiveType"
            class="agent-package-grid"
            @update:model-value="onSelectAgentPackage"
        >
          <van-radio
              v-for="item in agentPackageList"
              :key="item.agentId"
              :name="item.agentId"
              class="agent-package-card"
              :class="{ 'is-active': agentPackageActiveType === item.agentId }"
          >
            <div class="combo-btn">
              <div class="package-card__head">
                <span class="package-name">{{ item.packageName }}</span>
                <span class="package-check" aria-hidden="true">
                  <svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor"
                       stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
                    <path d="m5 12 4.5 4.5L19 7"/>
                  </svg>
                </span>
              </div>
              <span v-if="Number(item.billingCycleDays || 0) > 0" class="package-duration">
                {{ item.billingCycleDays }} 天有效期
              </span>
              <div class="package-price">
                <span class="package-price__value">{{ formatAmount(item.price) }}</span>
                <span class="package-price__unit">金额</span>
              </div>
              <div class="package-cost">
                <template v-if="packageSaving(item) > 0">
                  <del>{{ formatAmount(item.costPrice) }} 金额</del>
                  <span class="package-saving">
                    省 {{ formatAmount(packageSaving(item)) }}
                  </span>
                </template>
                <template v-else>
                  <span class="package-cost__placeholder"></span>
                </template>
              </div>
              <p v-if="item.description" class="package-desc">{{ item.description }}</p>
            </div>
          </van-radio>
        </van-radio-group>
        <div v-else class="member-empty-tip">暂无可开通的会员套餐</div>
      </div>

      <div class="agent-field">
        <div class="agent-field-head">
          <div class="agent-field-label">
            <span class="agent-field-step">2</span>
            <span>支付方式</span>
          </div>
        </div>
        <van-radio-group
            v-if="paymentList.length > 0"
            v-model="paymentActiveType"
            class="member-payment-grid"
            @update:model-value="onSelectPayment"
        >
          <van-radio
              v-for="item in paymentList"
              :key="item.id"
              :name="item.id"
              class="member-payment-card"
              :class="{ 'is-active': paymentActiveType === item.id }"
          >
            <div class="payment-btn">
              <span
                  class="payment-icon"
                  :style="{ '--pay-color': getPaymentMeta(item).color }"
              >
                <van-image
                    v-if="getPaymentMeta(item).icon"
                    width="20"
                    height="20"
                    fit="contain"
                    :src="getPaymentMeta(item).icon"
                />
              </span>
              <span class="payment-info">
                <span class="payment-name">{{ getPaymentMeta(item).name }}</span>
                <span v-if="item.driver === 'balance'" class="payment-balance">
                  余额 {{ formatCompactAmount(memberStore.info?.balance) }}
                </span>
              </span>
              <span class="payment-check" aria-hidden="true">
                <svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor"
                     stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
                  <path d="m5 12 4.5 4.5L19 7"/>
                </svg>
              </span>
            </div>
          </van-radio>
        </van-radio-group>
        <div v-else class="member-empty-tip">暂无可用支付方式</div>
      </div>

      <div class="member-payment-footer">
        <div class="member-payment-summary">
          <div class="member-payment-summary__package">
            <span class="member-payment-summary__label">已选套餐</span>
            <strong class="member-payment-summary__value">
              {{ agentPackage?.packageName || '未选择套餐' }}
            </strong>
          </div>
          <div class="member-payment-summary__price">
            <span class="member-payment-summary__label">应付金额</span>
            <strong class="member-payment-summary__amount">
              {{ selectedPrice }}<small>金额</small>
            </strong>
          </div>
        </div>
        <van-button
            block
            type="primary"
            class="agent-submit-btn"
            :loading="submitLoading"
            :disabled="submitLoading || !agentPackageList.length || !paymentList.length"
            @click="onOpenConfirm"
        >
          {{ submitLoading ? '正在提交...' : submitLabel }}
        </van-button>
        <p class="member-payment-note">
          <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor"
               stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="m5 12 4.5 4.5L19 7"/>
          </svg>
          支付成功后会员权益立即生效
        </p>
      </div>
    </div>

    <desktop-user-join-agent-submit-dialog
        v-model:visible="showSubmitDialog"
        :payment-result="paymentResult"
        :agent-package="agentPackage"
    />
    <desktop-user-join-agent-open-minded-confirm
        v-model:visible="showOpenConfirm"
        :agent-package="agentPackage"
        @done="onSubmit"
    />
  </section>
</template>

<style scoped lang="less">
.member-purchase-card {
  padding: 16px 14px;
  border: var(--bomaos-border-color);
  border-radius: 18px;
  background-color: var(--bomaos-background-color);
}

.member-purchase-head {
  padding-bottom: 14px;
  border-bottom: var(--bomaos-border-color);
}

.member-purchase-head__title {
  margin: 0;
  color: var(--bomaos-text-color);
  font-size: 16px;
  font-weight: 700;
  line-height: 1.4;
}

.member-purchase-head__desc {
  margin: 4px 0 0;
  color: var(--bomaos-text-color-2);
  font-size: 12px;
  line-height: 1.5;
}

.agent-form {
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding-top: 14px;
}

.agent-field-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 10px;
}

.agent-field-label {
  display: flex;
  align-items: center;
  gap: 6px;
  color: var(--bomaos-text-color);
  font-size: 13px;
  font-weight: 600;
  line-height: 1.4;
}

.agent-field-step {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 20px;
  height: 20px;
  border-radius: 50%;
  background: var(--bomaos-color-1);
  color: var(--bomaos-color-primary);
  font-size: 11px;
  font-weight: 700;
  line-height: 1;
}

.agent-field-tip {
  color: var(--bomaos-text-color-2);
  font-size: 11px;
  line-height: 1.4;
}

.agent-package-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 10px;
  width: 100%;
}

.agent-package-card,
.member-payment-card {
  position: relative;
  display: flex;
  box-sizing: border-box;
  align-items: stretch;
  width: 100%;
  margin: 0;
  overflow: hidden;
  border: 1px solid var(--bomaos-gray-4);
  border-radius: 14px;
  background: var(--bomaos-gray-1);
  color: var(--bomaos-text-color);
  transition:
    border-color 0.18s ease,
    background-color 0.18s ease,
    box-shadow 0.18s ease;

  :deep(.van-radio__icon) {
    display: none;
  }

  :deep(.van-radio__label) {
    flex: 1;
    width: 100%;
    margin-left: 0;
    padding: 0;
    color: inherit;
  }

  &.is-active {
    border-color: var(--bomaos-color-primary);
    background: var(--bomaos-color-2);
    box-shadow: 0 6px 16px -14px var(--bomaos-color-primary);
  }
}

.agent-package-card {
  padding: 13px 11px 12px;
}

.combo-btn {
  display: flex;
  flex: 1;
  flex-direction: column;
  align-items: flex-start;
  text-align: left;
}

.package-card__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  width: 100%;
}

.package-name {
  overflow: hidden;
  color: var(--bomaos-text-color);
  font-size: 14px;
  font-weight: 700;
  line-height: 1.4;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.package-check,
.payment-check {
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: 18px;
  height: 18px;
  border: 1.5px solid var(--bomaos-gray-5);
  border-radius: 50%;
  background: transparent;
  color: transparent;
  transition:
    border-color 0.18s ease,
    background-color 0.18s ease,
    color 0.18s ease;
}

.agent-package-card.is-active .package-check,
.member-payment-card.is-active .payment-check {
  border-color: var(--bomaos-color-primary);
  background: var(--bomaos-color-primary);
  color: #fff;
}

.package-duration {
  display: inline-flex;
  align-items: center;
  margin-top: 7px;
  padding: 2px 7px;
  border-radius: 999px;
  background: var(--bomaos-gray-2);
  color: var(--bomaos-text-color-2);
  font-size: 11px;
  line-height: 1.45;
}

.agent-package-card.is-active .package-duration {
  background: color-mix(in srgb, var(--bomaos-color-primary) 14%, transparent);
  color: var(--bomaos-color-primary);
}

.package-price {
  display: flex;
  align-items: baseline;
  gap: 3px;
  margin-top: 10px;
  line-height: 1;
}

.package-price__value {
  color: var(--bomaos-color-primary);
  font-size: 24px;
  font-variant-numeric: tabular-nums;
  font-weight: 700;
  letter-spacing: -0.3px;
}

.package-price__unit {
  color: var(--bomaos-text-color-2);
  font-size: 12px;
  font-weight: 500;
}

.package-cost {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 5px;
  min-height: 17px;
  margin-top: 8px;
  color: var(--bomaos-text-color-2);
  font-size: 11px;
  line-height: 1.4;

  del {
    color: var(--bomaos-text-color-2);
  }
}

.package-saving {
  padding: 1px 5px;
  border-radius: 5px;
  background: color-mix(in srgb, var(--bomaos-color-primary) 12%, transparent);
  color: var(--bomaos-color-primary);
  font-size: 10px;
  font-weight: 600;
  line-height: 1.5;
}

.package-desc {
  display: -webkit-box;
  margin: 7px 0 0;
  overflow: hidden;
  color: var(--bomaos-text-color-2);
  font-size: 11px;
  line-height: 1.5;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  overflow-wrap: anywhere;
}

.agent-package-card:last-child:nth-child(odd) {
  grid-column: 1 / -1;
}

.agent-package-card:last-child:nth-child(odd) .combo-btn {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  grid-template-areas:
    "head head"
    "duration price"
    "cost cost"
    "desc desc";
  align-items: center;
  column-gap: 12px;
}

.agent-package-card:last-child:nth-child(odd) .package-card__head {
  grid-area: head;
}

.agent-package-card:last-child:nth-child(odd) .package-duration {
  grid-area: duration;
  justify-self: start;
  margin-top: 6px;
}

.agent-package-card:last-child:nth-child(odd) .package-price {
  grid-area: price;
  justify-self: end;
  margin-top: 0;
}

.agent-package-card:last-child:nth-child(odd) .package-cost {
  grid-area: cost;
  justify-self: end;
  justify-content: flex-end;
  margin-top: 6px;
}

.agent-package-card:last-child:nth-child(odd) .package-desc {
  grid-area: desc;
  margin-top: 9px;
}

.member-payment-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(190px, 1fr));
  gap: 10px;
  width: 100%;
}

.member-payment-card {
  padding: 11px 9px;
}

.payment-btn {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  min-width: 0;
}

.payment-icon {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  overflow: hidden;
  border-radius: 10px;
  background: color-mix(
    in srgb,
    var(--pay-color, var(--bomaos-color-primary)) 12%,
    var(--bomaos-background-color)
  );

  :deep(.van-image),
  :deep(img) {
    display: block;
    width: 20px;
    height: 20px;
    object-fit: contain;
  }
}

.payment-info {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.payment-name {
  overflow: hidden;
  color: var(--bomaos-text-color);
  font-size: 14px;
  font-weight: 500;
  line-height: 1.35;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.payment-balance {
  overflow: hidden;
  color: var(--bomaos-text-color-2);
  font-size: 11px;
  line-height: 1.3;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.payment-check {
  width: 16px;
  height: 16px;
  margin-left: auto;
}

.member-empty-tip {
  padding: 18px 12px;
  border: 1px dashed var(--bomaos-gray-4);
  border-radius: 12px;
  background: var(--bomaos-gray-1);
  color: var(--bomaos-text-color-2);
  font-size: 12px;
  line-height: 1.5;
  text-align: center;
}

.member-payment-footer {
  padding-top: 14px;
  border-top: var(--bomaos-border-color);
}

.member-payment-summary {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 12px;
}

.member-payment-summary__package,
.member-payment-summary__price {
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
}

.member-payment-summary__price {
  align-items: flex-end;
  flex-shrink: 0;
}

.member-payment-summary__label {
  color: var(--bomaos-text-color-2);
  font-size: 11px;
  line-height: 1.4;
}

.member-payment-summary__value {
  overflow: hidden;
  color: var(--bomaos-text-color);
  font-size: 14px;
  font-weight: 600;
  line-height: 1.4;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.member-payment-summary__amount {
  color: var(--bomaos-color-primary);
  font-size: 21px;
  font-variant-numeric: tabular-nums;
  font-weight: 700;
  line-height: 1;

  small {
    margin-left: 3px;
    color: var(--bomaos-text-color-2);
    font-size: 11px;
    font-weight: 500;
  }
}

.agent-submit-btn {
  width: 100%;
  height: 46px;
  margin: 0;
  border: 0;
  border-radius: 13px;
  background: linear-gradient(135deg, var(--bg-gradient-from) 0%, var(--bg-gradient-to) 100%);
  color: #fff;
  font-family: inherit;
  font-size: 15px;
  font-weight: 600;
  box-shadow: 0 8px 18px -10px color-mix(in srgb, var(--bg-gradient-from) 75%, transparent);

  &:active {
    opacity: 0.92;
  }
}

.member-payment-note {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  margin: 9px 0 0;
  color: var(--bomaos-text-color-2);
  font-size: 11px;
  line-height: 1.4;

  svg {
    flex-shrink: 0;
    color: var(--bomaos-color-primary);
  }
}
</style>
