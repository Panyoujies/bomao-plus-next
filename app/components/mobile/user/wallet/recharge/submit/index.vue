<script setup lang="ts">
import type {PayConfig} from "~/api/settings/pay-config/model";
import {listPayConfigs} from "~/api/settings/pay-config";
import type {RechargeParam} from "~/api/income/recharge-record/model";
import {createRechargeRecord} from "~/api/income/recharge-record";
import {useSettingStore} from "~/store/useSettingStore";
import type {StoreSetting} from "~/api/settings/store-setting/model";
import type {PaymentResult} from "~/api/income/orders/model";
import {getNameAndColor, getPaymentName} from "~/utils/common-util";

const { $isMobile, $isDesktop, $isTablet } = useNuxtApp();

const setting = useSettingStore().setting as StoreSetting;

const emit = defineEmits<{
  (e: 'done', paymentResult: PaymentResult): void
  (e: 'update:visible', visible: boolean): void;
}>();

const props = defineProps<{
  // 弹窗是否打开
  visible: boolean;
}>();

/* 更新visible */
const updateVisible = (value: boolean) => {
  emit('update:visible', value);
};

/* 关闭按钮 */
const beforeClose = () => {
  updateVisible(false);
}

const paymentActiveType = ref<number>(0);
const payment = ref<PayConfig>({});
const paymentList = ref<PayConfig[]>([]);

// 表单数据
const {form, resetFields} = useFormData<RechargeParam>({
  money: setting.minDepositAmount,
  paymentType: ''
});

const excludedDrivers = ["balance"];
await useAsyncData("read_pay_config", async () => {
  try {
    return await listPayConfigs();
  } catch (e) {
    return [] as PayConfig[];
  }
}).then((d) => {
  const configs = Array.isArray(d.data.value) ? (d.data.value as PayConfig[]) : [];
  paymentList.value = configs.filter((config) => {
    const isNotExcluded = !excludedDrivers.includes(config.driver as string);

    // 判断是否开启金额支付
    if (config.isBalance === 1) {
      // 如果是移动设备或平板，过滤支持移动端的配置
      if ($isMobile() || $isTablet()) {
        return isNotExcluded && config.isMobile === 1;
      }
      // 如果是电脑端设备，过滤支持电脑端的配置
      else if ($isDesktop()) {
        return isNotExcluded && config.isDesktop === 1;
      }
    }
    return false; // 如果设备类型不明确，不显示任何配置
  });
})

const minMoney = computed(() => Number(payment.value.minLimit ?? 1));
const maxMoney = computed(() => Number(payment.value.maxLimit ?? 10000));
const moneyInput = ref<string>('');
const moneyError = ref<string>('');

const syncMoneyInput = () => {
  moneyInput.value = form.money === undefined || form.money === null ? '' : String(form.money);
};

const validateMoney = (): string => {
  if (form.money === undefined || form.money === null || Number.isNaN(Number(form.money))) {
    return '请输入充值金额';
  }
  const value = Number(form.money);
  if (value < minMoney.value) {
    return `金额不能小于 ${minMoney.value}`;
  }
  if (value > maxMoney.value) {
    return `金额不能超过 ${maxMoney.value}`;
  }
  return '';
};

/**
 * 切换支付方式
 * @param value
 */
const onSwitchPayment = (value: PayConfig) => {
  payment.value = value;
  paymentActiveType.value = value.id as number;
  form.money = minMoney.value;
  form.paymentType = value.driver as string;
  moneyError.value = '';
  syncMoneyInput();
};

const onPaymentSelect = (value: string | number | boolean) => {
  const selected = paymentList.value.find((item) => item.id === Number(value));
  if (selected) {
    onSwitchPayment(selected);
  }
};

const quickAmounts = computed(() => {
  const min = minMoney.value;
  const max = maxMoney.value;
  return [10, 50, 100, 200, 500].filter((value) => value >= min && value <= max);
});

const selectQuickAmount = (amount: number) => {
  form.money = amount;
  moneyError.value = '';
  syncMoneyInput();
};

const onMoneyInput = (value: string) => {
  moneyError.value = '';
  const trimmed = String(value ?? '').trim();
  if (!trimmed) {
    form.money = undefined;
    return;
  }
  const num = Number(trimmed);
  form.money = Number.isFinite(num) ? num : undefined;
};

const onBlurMoney = () => {
  moneyError.value = validateMoney();
};

watch(() => form.money, (value) => {
  const next = value === undefined || value === null ? '' : String(value);
  if (moneyInput.value !== next) {
    moneyInput.value = next;
  }
});

/**
 * 提交按钮加载
 */
const submitLoading = ref<boolean>(false);

const onSubmit = async () => {
  if (submitLoading.value || !paymentList.value.length) return;
  if (!form.paymentType) {
    showNotify({ type: 'warning', message: '请选择付款方式' });
    return;
  }
  const error = validateMoney();
  if (error) {
    moneyError.value = error;
    showNotify({ type: 'warning', message: error });
    return;
  }
  moneyError.value = '';
  submitLoading.value = true;
  showLoadingToast({
    duration: 0,
    forbidClick: true,
    message: '正在创建订单...',
  });
  try {
    const d = await createRechargeRecord(form);
    closeToast();
    showNotify({ type: 'success', message: '订单创建完成，请尽快完成支付' });
    setTimeout(() => {
      submitLoading.value = false;
      updateVisible(false);
      const result = d as PaymentResult;
      emit('done', {
        ...result,
        paymentName: result.paymentName || payment.value?.name || undefined
      });
    }, 800);
  } catch (error: any) {
    closeToast();
    submitLoading.value = false;
    showNotify({ type: 'warning', message: error?.message || '创建订单失败' });
  }
}

watch(() => props.visible, (visible) => {
  if (visible) {
    if (paymentList.value.length > 0) {
      const active = paymentList.value.find((item) => item.id === paymentActiveType.value)
          || paymentList.value[0];
      onSwitchPayment(active);
    } else {
      payment.value = {};
      paymentActiveType.value = 0;
    }
  } else {
    resetFields();
    payment.value = {};
    paymentActiveType.value = 0;
  }
})
</script>

<template>
  <!-- 底部弹出 -->
  <van-popup
      teleport="body"
      :show="visible"
      position="bottom"
      round
      safe-area-inset-bottom
      :before-close="beforeClose"
      class="recharge-popup"
  >
    <div class="recharge-sheet">
      <div class="recharge-sheet__handle" aria-hidden="true"></div>
      <button
          type="button"
          class="recharge-close"
          aria-label="关闭"
          @click="beforeClose"
      >
        <van-icon name="cross"/>
      </button>

      <div class="recharge-header">
        <div class="recharge-header__icon" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor"
               stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
            <circle cx="12" cy="12" r="8.5"/>
            <path d="M12 7.5v9M7.5 12h9"/>
          </svg>
        </div>
        <div class="recharge-header__text">
          <h3 class="recharge-header__title">充值金额</h3>
          <p class="recharge-header__desc">选择支付方式并输入充值数量</p>
        </div>
      </div>

      <div class="recharge-body">
        <div class="recharge-notice">
          <span class="recharge-notice__icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor"
                 stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <circle cx="12" cy="12" r="9"/>
              <path d="M12 11v5M12 8h.01"/>
            </svg>
          </span>
          <div class="recharge-notice__text">
            <div class="recharge-notice__title">充值说明</div>
            <p>
              金额与人民币 1:1，微信支付可能延迟到账。本弹窗输入的金额单位为元，选择数字货币支付后，跳转支付页面将显示按实时汇率计算的数字货币数量，转账时必须按照该数量进行，否则无法自动到账。金额不可提现或转让，请按需充值。
            </p>
          </div>
        </div>

        <div class="recharge-form">
          <div class="field-block">
            <label class="field-label">
              支付方式<span class="field-required">*</span>
            </label>
            <van-radio-group
                v-if="paymentList.length > 0"
                v-model="paymentActiveType"
                class="payment-grid"
                @update:model-value="onPaymentSelect"
            >
              <van-radio
                  v-for="item in paymentList"
                  :key="item.id"
                  :name="item.id"
                  class="payment-card"
                  :class="{ 'is-active': paymentActiveType == item.id }"
              >
                <span class="payment-card__icon">
                  <img
                      :src="getNameAndColor(item.driver as string).icon"
                      :alt="item.name || ''"
                  />
                </span>
                <span class="payment-card__name">{{ getPaymentName(item.driver, item.name, '支付方式') }}</span>
                <span v-if="paymentActiveType == item.id" class="payment-card__check" aria-hidden="true">
                  <svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor"
                       stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
                    <path d="m5 12 4.5 4.5L19 7"/>
                  </svg>
                </span>
              </van-radio>
            </van-radio-group>
            <div v-else class="payment-empty">暂无可用支付方式</div>
          </div>

          <div class="field-block">
            <label class="field-label">
              充值金额<span class="field-required">*</span>
            </label>
            <van-field
                v-model="moneyInput"
                type="number"
                inputmode="decimal"
                class="bomaos-vant-field"
                :border="false"
                placeholder="请输入要充值的金额"
                :error-message="moneyError"
                @update:model-value="onMoneyInput"
                @blur="onBlurMoney"
            >
              <template #left-icon>
                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor"
                     stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <circle cx="12" cy="12" r="8.5"/>
                  <path d="M12 8v8M8 12h8"/>
                </svg>
              </template>
              <template #right-icon>
                <span class="field-unit">金额</span>
              </template>
            </van-field>

            <div v-if="quickAmounts.length > 0" class="amount-presets">
              <van-button
                  v-for="amount in quickAmounts"
                  :key="amount"
                  size="small"
                  class="amount-preset"
                  :class="{ 'is-active': Number(form.money) === amount }"
                  @click="selectQuickAmount(amount)"
              >
                {{ amount }}
              </van-button>
            </div>

            <div class="amount-range">
              单笔充值范围：{{ minMoney }} - {{ maxMoney }} 元
            </div>
          </div>
        </div>
        <p class="recharge-tip">
          <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor"
               stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="m5 12 4.5 4.5L19 7"/>
          </svg>
          支付完成后，金额将自动到账
        </p>
      </div>

      <div class="recharge-footer">
        <van-button
            block
            type="primary"
            class="recharge-submit"
            :loading="submitLoading"
            :disabled="submitLoading || paymentList.length === 0"
            @click="onSubmit"
        >
          {{ submitLoading ? '正在创建订单...' : '立即充值' }}
        </van-button>
      </div>
    </div>
  </van-popup>
</template>

<style lang="less" scoped>
.recharge-sheet {
  position: relative;
  display: flex;
  flex-direction: column;
  max-height: 88vh;
  overflow: hidden;
  background: var(--bomaos-background-color);
  color: var(--bomaos-text-color);
}

.recharge-sheet__handle {
  width: 36px;
  height: 4px;
  margin: 9px auto 0;
  border-radius: 999px;
  background: var(--bomaos-gray-5);
}

.recharge-close {
  position: absolute;
  top: 12px;
  right: 12px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: var(--bomaos-gray-2);
  color: var(--bomaos-text-color-2);
  font-size: 15px;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;

  &:active {
    background: var(--bomaos-gray-3);
  }
}

.recharge-header {
  flex: none;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 18px 0;
  padding-right: 52px;
}

.recharge-header__icon {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  border-radius: 14px;
  background: linear-gradient(135deg, var(--bg-gradient-from) 0%, var(--bg-gradient-to) 100%);
  color: #fff;
  box-shadow: 0 6px 14px -4px color-mix(in srgb, var(--bg-gradient-from) 45%, transparent);
}

.recharge-header__title {
  margin: 0;
  color: var(--bomaos-text-color);
  font-size: 18px;
  font-weight: 700;
  line-height: 1.3;
}

.recharge-header__desc {
  margin: 4px 0 0;
  color: var(--bomaos-text-color-3);
  font-size: 12px;
  line-height: 1.4;
}

.recharge-body {
  flex: 1;
  min-height: 0;
  padding: 16px 18px 16px;
  overflow-y: auto;
  -webkit-overflow-scrolling: touch;
}

.recharge-notice {
  display: flex;
  align-items: flex-start;
  gap: 9px;
  padding: 11px 12px;
  border: 1px solid rgba(240, 160, 32, 0.22);
  border-radius: 12px;
  background: rgba(240, 160, 32, 0.09);
  color: #a56716;
}

.recharge-notice__icon {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  margin-top: 1px;
  color: #f0a020;
}

.recharge-notice__text {
  min-width: 0;
  font-size: 12px;
  line-height: 1.65;

  p {
    margin: 0;
  }
}

.recharge-notice__title {
  margin-bottom: 2px;
  color: #b26a00;
  font-size: 12px;
  font-weight: 600;
}

html.dark .recharge-notice {
  color: #d9b687;
}

html.dark .recharge-notice__title {
  color: #f2c97d;
}

.recharge-form {
  margin-top: 16px;
}

.field-block {
  margin-bottom: 14px;
}

.field-label {
  display: flex;
  align-items: center;
  gap: 3px;
  margin-bottom: 7px;
  color: var(--bomaos-text-color);
  font-size: 13px;
  font-weight: 600;
  line-height: 1.4;
}

.field-required {
  color: #f56c6c;
}

.field-unit {
  color: var(--bomaos-text-color-3);
  font-size: 13px;
}

.payment-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
  width: 100%;
}

.payment-card {
  display: flex;
  align-items: center;
  gap: 8px;
  box-sizing: border-box;
  width: 100%;
  height: 48px;
  padding: 0 12px;
  border: 1px solid var(--bomaos-gray-4);
  border-radius: 13px;
  background: var(--bomaos-gray-1);
  color: var(--bomaos-text-color);
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
  transition: border-color 0.18s ease, background-color 0.18s ease, color 0.18s ease;
  -webkit-tap-highlight-color: transparent;

  :deep(.van-radio__icon) {
    display: none;
  }

  :deep(.van-radio__label) {
    display: flex;
    flex: 1;
    align-items: center;
    gap: 8px;
    min-width: 0;
    margin-left: 0;
    padding: 0;
    color: inherit;
  }

  &.is-active {
    border-color: var(--bomaos-color-primary);
    background: var(--bomaos-color-2);
    color: var(--bomaos-color-primary);
  }
}

.payment-card__icon {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;

  img {
    width: 24px;
    height: 24px;
    object-fit: contain;
  }
}

.payment-card__name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-align: left;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.payment-card__check {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 17px;
  height: 17px;
  border-radius: 50%;
  background: var(--bomaos-color-primary);
  color: #fff;
}

.payment-empty {
  width: 100%;
  padding: 14px;
  border: 1px dashed var(--bomaos-gray-4);
  border-radius: 12px;
  color: var(--bomaos-text-color-3);
  font-size: 13px;
  text-align: center;
}

.amount-presets {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 10px;
}

.amount-preset {
  flex: 1;
  min-width: 52px;
  height: 32px;
  margin: 0;
  padding: 0 8px;
  border: 1px solid var(--bomaos-gray-4);
  border-radius: 9px;
  background: var(--bomaos-background-color);
  color: var(--bomaos-text-color-2);
  font-family: inherit;
  font-size: 12px;
  font-weight: 500;

  &.is-active {
    border-color: var(--bomaos-color-primary);
    background: var(--bomaos-color-2);
    color: var(--bomaos-color-primary);
  }
}

.amount-range {
  margin-top: 8px;
  color: var(--bomaos-text-color-3);
  font-size: 11px;
  line-height: 1.4;
}

.recharge-footer {
  flex: none;
  padding: 10px 18px 14px;
  border-top: var(--bomaos-border-color);
  background-color: var(--bomaos-background-color);
}

.recharge-submit {
  width: 100%;
  height: 48px;
  margin: 0;
  border: 0;
  border-radius: 14px;
  background: linear-gradient(135deg, var(--bg-gradient-from) 0%, var(--bg-gradient-to) 100%);
  color: #fff;
  font-family: inherit;
  font-size: 15px;
  font-weight: 600;
  box-shadow: 0 6px 14px -6px color-mix(in srgb, var(--bg-gradient-from) 65%, transparent);

  &:disabled {
    opacity: 0.6;
  }
}

.recharge-tip {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  margin: 12px 0 0;
  color: var(--bomaos-text-color-3);
  font-size: 11px;
  line-height: 1.5;

  svg {
    flex: none;
    color: #18a058;
  }
}

@keyframes recharge-spin {
  to {
    transform: rotate(360deg);
  }
}
</style>
