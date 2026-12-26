<template>
  <van-popup
      teleport="body"
      v-model:show="popupVisible"
      position="bottom"
      round
      safe-area-inset-bottom
      :z-index="1999"
      class="withdraw-popup"
      :style="{ backgroundColor: 'var(--bomaos-background-color)' }"
  >
    <div class="withdraw-sheet">
        <div class="withdraw-sheet__handle" aria-hidden="true"></div>
        <button
            type="button"
            class="withdraw-close"
            aria-label="关闭"
            @click="updateVisible(false)"
        >
          <van-icon name="cross"/>
        </button>

        <div class="withdraw-header">
          <div class="withdraw-header__icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor"
                 stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
              <path d="M12 4v11M7.5 10.5 12 15l4.5-4.5"/>
              <path d="M5 19h14"/>
            </svg>
          </div>
          <div class="withdraw-header__text">
            <h3>提现积分</h3>
            <p>最低 {{ formatAmount(minWithdraw) }} 积分起提，手续费 {{ setting.withdrawRatio ?? 0 }}%</p>
          </div>
        </div>

        <div class="withdraw-body">
          <div class="withdraw-balance-card">
            <div>
              <span class="withdraw-balance-card__label">可提现积分</span>
              <div class="withdraw-balance-card__value">
                {{ formatAmount(maxWithdraw) }}<small>积分</small>
              </div>
            </div>
            <button
                type="button"
                class="withdraw-all-btn"
                :disabled="maxWithdraw <= 0"
                @click="fillAll"
            >
              全部提现
            </button>
          </div>

          <div class="withdraw-notice">
            <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor"
                 stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <circle cx="12" cy="12" r="9"/>
              <path d="M12 11v5M12 8h.01"/>
            </svg>
            <span>
              积分满 {{ formatAmount(minWithdraw) }} 才可提现，提现手续费：{{ setting.withdrawRatio ?? 0 }}%，提现积分扣除手续费后作为金额发放，请认真填写收款信息，提交申请后必须联系客服确认收款选项，否则不处理提现请求。
            </span>
          </div>

          <van-form class="withdraw-form" @submit="onSubmit">
            <div class="withdraw-field">
              <label class="withdraw-label">
                提现积分<span class="withdraw-required">*</span>
              </label>
              <van-field
                  v-model="moneyInput"
                  name="money"
                  type="number"
                  inputmode="decimal"
                  class="bomaos-vant-field"
                  :border="false"
                  placeholder="请输入要提现的积分"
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
                  <span class="withdraw-unit">积分</span>
                </template>
              </van-field>
              <div class="withdraw-fee-preview">
                <div class="withdraw-fee-cell">
                  <span>手续费</span>
                  <strong>{{ formatAmount(feePreview) }} 积分</strong>
                </div>
                <div class="withdraw-fee-cell withdraw-fee-cell--right">
                  <span>实际到账</span>
                  <strong class="is-primary">{{ formatAmount(actualPreview) }} 金额</strong>
                </div>
              </div>
            </div>

            <div class="withdraw-field">
              <label class="withdraw-label">选择收款类型</label>
              <van-field
                  :model-value="withdrawTypeLabel"
                  readonly
                  is-link
                  class="bomaos-vant-field"
                  :border="false"
                  placeholder="请选择收款类型"
                  @click="showTypeSheet = true"
              >
                <template #left-icon>
                  <img
                      v-if="form.withdrawType"
                      :src="`/assets/images/payment/${form.withdrawType}.svg`"
                      :alt="withdrawTypeLabel"
                      class="withdraw-type-icon"
                  />
                </template>
              </van-field>
            </div>

            <div class="withdraw-field">
              <label class="withdraw-label">
                {{ form.withdrawType === 'usdt' ? 'USDT-TRC20 收款地址' : '支付宝账号' }}
                <span class="withdraw-required">*</span>
              </label>
              <van-field
                  v-model="form.account"
                  name="account"
                  class="bomaos-vant-field"
                  :border="false"
                  clearable
                  :placeholder="form.withdrawType === 'usdt' ? '请输入USDT-TRC20 收款地址' : '请输入收款支付宝帐号'"
                  :error-message="accountError"
                  @update:model-value="accountError = ''"
                  @blur="onBlurAccount"
              />
            </div>

            <div v-if="form.withdrawType === 'alipay'" class="withdraw-field">
              <label class="withdraw-label">
                支付宝姓名<span class="withdraw-required">*</span>
              </label>
              <van-field
                  v-model="form.username"
                  name="username"
                  class="bomaos-vant-field"
                  :border="false"
                  clearable
                  placeholder="请输入收款支付宝姓名"
                  :error-message="usernameError"
                  @update:model-value="usernameError = ''"
                  @blur="onBlurUsername"
              />
            </div>
          </van-form>
        </div>

        <div class="withdraw-footer">
          <van-button
              block
              type="primary"
              native-type="button"
              class="withdraw-submit"
              loading-text="正在提交中..."
              :loading="submitLoading"
              :disabled="submitLoading"
              @click="onSubmit"
          >
            立即提现
          </van-button>
        </div>
    </div>

    <van-popup
        teleport="body"
      v-model:show="showTypeSheet"
        class="withdraw-type-sheet"
        position="bottom"
        round
        safe-area-inset-bottom
    >
      <div class="withdraw-type-sheet__title">选择收款类型</div>
      <div class="withdraw-type-list">
        <van-cell
            v-for="item in withdrawTypeOptions"
            :key="item.value"
            clickable
            class="withdraw-type-option"
            :class="{ 'is-active': form.withdrawType === item.value }"
            :title="item.label"
            @click="onSelectWithdrawType(item.value)"
        >
          <template #icon>
            <img :src="`/assets/images/payment/${item.value}.svg`" :alt="item.label" class="withdraw-type-icon"/>
          </template>
          <template #right-icon>
            <van-icon v-if="form.withdrawType === item.value" name="success" color="var(--bomaos-color-primary)"/>
          </template>
        </van-cell>
      </div>
      <div class="withdraw-type-sheet__cancel">
        <van-button block class="withdraw-type-cancel-btn" @click="showTypeSheet = false">取消</van-button>
      </div>
    </van-popup>
  </van-popup>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { createWithdraw } from '~/api/member/withdraw-record';
import { showNotify, showToast } from 'vant';
import type { CreateWithdrawParam } from '~/api/member/spread/model';
import { useSettingStore } from '~/store/useSettingStore';
import type { StoreSetting } from '~/api/settings/store-setting/model';
import { useMemberStore } from '~/store/useMemberStore';
import { storeToRefs } from 'pinia';
import { formatAmount } from '~/utils/common-util';

const setting = useSettingStore().setting || ({} as StoreSetting);
const memberStore = useMemberStore();
const { info } = storeToRefs(memberStore);
const maxWithdraw = computed(() => Number(info.value?.rebateAmount ?? 0));
const minWithdraw = computed(() => Number(setting.minWithdrawAmount ?? 0));
const feePreview = computed(() => {
  const amount = Number(form.money ?? 0);
  return amount * Number(setting.withdrawRatio ?? 0) / 100;
});
const actualPreview = computed(() =>
  Math.max(0, Number(form.money ?? 0) - feePreview.value)
);

const props = defineProps<{
  // 弹窗是否打开
  visible: boolean;
}>();

const emit = defineEmits<{
  (e: 'done'): void;
  (e: 'update:visible', visible: boolean): void;
}>();

const popupVisible = computed({
  get: () => props.visible,
  set: (value: boolean) => updateVisible(value)
});

/* 更新visible */
const updateVisible = (value: boolean) => {
  emit('update:visible', value);
};

const showTypeSheet = ref(false);
const withdrawTypeOptions = [
  { label: 'USDT-TRC20', value: 'usdt' },
  { label: '支付宝', value: 'alipay' }
];
const withdrawTypeLabel = computed(
  () =>
    withdrawTypeOptions.find((item) => item.value === form.withdrawType)?.label ||
    '请选择收款类型'
);

const onSelectWithdrawType = (value: string) => {
  form.withdrawType = value;
  accountError.value = '';
  usernameError.value = '';
  showTypeSheet.value = false;
};

const { form, resetFields } = useFormData<CreateWithdrawParam>({
  withdrawType: 'usdt',
  account: '',
  username: '',
  money: undefined
});

const moneyInput = ref<string>('');
const moneyError = ref<string>('');
const accountError = ref<string>('');
const usernameError = ref<string>('');

const validateMoney = (): string => {
  const raw = String(moneyInput.value ?? '').trim();
  if (!raw || form.money === undefined || form.money === null) {
    return '请输入提现积分';
  }
  const amount = Number(form.money);
  if (!Number.isFinite(amount) || amount <= 0) {
    return '提现积分必须大于0';
  }
  if (amount < minWithdraw.value) {
    return `提现积分不能低于${minWithdraw.value}`;
  }
  if (amount > maxWithdraw.value) {
    return '提现积分不能超过可用积分';
  }
  return '';
};

const validateAccount = (): string => {
  if (!String(form.account ?? '').trim()) {
    return form.withdrawType === 'usdt' ? '请输入USDT-TRC20 收款地址' : '请输入收款支付宝帐号';
  }
  return '';
};

const validateUsername = (): string => {
  if (form.withdrawType === 'alipay' && !String(form.username ?? '').trim()) {
    return '请输入收款支付宝姓名';
  }
  return '';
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

const onBlurAccount = () => {
  accountError.value = validateAccount();
};

const onBlurUsername = () => {
  usernameError.value = validateUsername();
};

const fillAll = () => {
  if (!Number.isFinite(maxWithdraw.value) || maxWithdraw.value <= 0) {
    showToast('暂无可提现积分');
    return;
  }
  form.money = maxWithdraw.value;
  moneyInput.value = String(maxWithdraw.value);
  moneyError.value = '';
};

/**
 * 提交按钮加载
 */
const submitLoading = ref<boolean>(false);

const onSubmit = () => {
  if (submitLoading.value) return;
  const moneyMessage = validateMoney();
  const accountMessage = validateAccount();
  const usernameMessage = validateUsername();
  moneyError.value = moneyMessage;
  accountError.value = accountMessage;
  usernameError.value = usernameMessage;
  const firstError = moneyMessage || accountMessage || usernameMessage;
  if (firstError) {
    showToast(firstError);
    return;
  }
  submitLoading.value = true;
  createWithdraw(form)
    .then((res) => {
      memberStore.fetchMemberInfo().finally(() => {
        submitLoading.value = false;
        showNotify({ type: 'success', message: res });
        updateVisible(false);
        emit('done');
      });
    })
    .catch((error) => {
      submitLoading.value = false;
      showNotify({ type: 'warning', message: error.message });
    });
};

/* 监听 重置数据 */
watch(
  () => props.visible,
  (visible) => {
    if (visible) {
      resetFields();
      moneyInput.value = '';
      moneyError.value = '';
      accountError.value = '';
      usernameError.value = '';
      showTypeSheet.value = false;
      memberStore.fetchMemberInfo().finally(() => {
        if (maxWithdraw.value > 0) {
          form.money = maxWithdraw.value;
        }
      });
    }
  }
);

watch(
  () => form.money,
  (value) => {
    const next = value === undefined || value === null ? '' : String(value);
    if (moneyInput.value !== next) {
      moneyInput.value = next;
    }
  }
);
</script>

<style scoped lang="less">
.withdraw-sheet {
  position: relative;
  display: flex;
  flex-direction: column;
  max-height: 88vh;
  overflow: hidden;
  background: var(--bomaos-background-color);
  color: var(--bomaos-text-color);
}

.withdraw-sheet__handle {
  width: 36px;
  height: 4px;
  margin: 9px auto 0;
  border-radius: 999px;
  background: var(--bomaos-gray-5);
}

.withdraw-close {
  position: absolute;
  top: 12px;
  right: 12px;
  z-index: 2;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: var(--bomaos-gray-1);
  color: var(--bomaos-text-color-2);
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
}

.withdraw-header {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 14px 16px 0;
}

.withdraw-header__icon {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: 42px;
  height: 42px;
  border-radius: 13px;
  background: var(--bomaos-color-1);
  color: var(--bomaos-color-primary);
}

.withdraw-header__text {
  min-width: 0;

  h3 {
    margin: 0;
    color: var(--bomaos-text-color);
    font-size: 17px;
    font-weight: 700;
    line-height: 1.4;
  }

  p {
    margin: 3px 0 0;
    color: var(--bomaos-text-color-2);
    font-size: 12px;
    line-height: 1.5;
  }
}

.withdraw-body {
  padding: 14px 16px 0;
  overflow-y: auto;
}

.withdraw-balance-card {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 14px;
  border: 1px solid var(--bomaos-color-primary-border);
  border-radius: 14px;
  background: var(--bomaos-color-2);
}

.withdraw-balance-card__label {
  color: var(--bomaos-text-color-2);
  font-size: 11px;
  line-height: 1.4;
}

.withdraw-balance-card__value {
  margin-top: 4px;
  color: var(--bomaos-color-primary);
  font-size: 23px;
  font-variant-numeric: tabular-nums;
  font-weight: 700;
  line-height: 1.1;

  small {
    margin-left: 4px;
    color: var(--bomaos-text-color-2);
    font-size: 11px;
    font-weight: 500;
  }
}

.withdraw-all-btn {
  flex-shrink: 0;
  height: 30px;
  padding: 0 11px;
  border: 1px solid var(--bomaos-color-primary-border);
  border-radius: 999px;
  background: var(--bomaos-background-color);
  color: var(--bomaos-color-primary);
  font-family: inherit;
  font-size: 11px;
  font-weight: 600;
  line-height: 1;
  cursor: pointer;

  &:disabled {
    opacity: 0.45;
    cursor: default;
  }
}

.withdraw-notice {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  margin-top: 12px;
  padding: 11px 12px;
  border: 1px solid color-mix(in srgb, #f59e0b 24%, transparent);
  border-radius: 12px;
  background: color-mix(in srgb, #f59e0b 10%, var(--bomaos-background-color));
  color: var(--bomaos-text-color-2);
  font-size: 12px;
  line-height: 1.6;

  svg {
    flex: none;
    margin-top: 2px;
    color: #f59e0b;
  }
}

.withdraw-form {
  margin-top: 14px;
}

.withdraw-field {
  margin-bottom: 13px;
}

.withdraw-label {
  display: flex;
  align-items: center;
  gap: 3px;
  margin-bottom: 7px;
  color: var(--bomaos-text-color);
  font-size: 13px;
  font-weight: 600;
  line-height: 1.4;
}

.withdraw-required {
  color: var(--bomaos-color-danger);
}

.withdraw-unit {
  color: var(--bomaos-text-color-2);
  font-size: 13px;
}

.withdraw-fee-preview {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-top: 8px;
  padding: 8px 10px;
  border-radius: 10px;
  background: var(--bomaos-gray-1);
}

.withdraw-fee-cell {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;

  &--right {
    align-items: flex-end;
    text-align: right;
  }

  span {
    color: var(--bomaos-text-color-2);
    font-size: 10px;
    line-height: 1.3;
  }

  strong {
    color: var(--bomaos-text-color);
    font-size: 12px;
    font-variant-numeric: tabular-nums;
    font-weight: 600;
    line-height: 1.4;

    &.is-primary {
      color: var(--bomaos-color-primary);
    }
  }
}

.withdraw-type-icon {
  flex: none;
  width: 20px;
  height: 20px;
  margin-right: 8px;
  object-fit: contain;
}

.withdraw-footer {
  padding: 12px 16px calc(14px + env(safe-area-inset-bottom));
  border-top: var(--bomaos-border-color);
  background: var(--bomaos-background-color);
}

.withdraw-submit {
  width: 100%;
  height: 46px;
  margin: 0;
  border: 0;
  border-radius: 13px;
  background: linear-gradient(135deg, var(--bg-gradient-from) 0%, var(--bg-gradient-to) 100%);
  box-shadow: 0 8px 18px -10px color-mix(in srgb, var(--bg-gradient-from) 75%, transparent);
  color: #fff;
  font-family: inherit;
  font-size: 15px;
  font-weight: 600;
}

.withdraw-type-sheet {
  overflow: hidden;
  background: var(--bomaos-background-color);
}

.withdraw-type-sheet__title {
  padding: 16px 16px 8px;
  color: var(--bomaos-text-color);
  font-size: 15px;
  font-weight: 600;
  text-align: center;
}

.withdraw-type-list {
  padding: 4px 12px 8px;
}

.withdraw-type-option {
  margin-bottom: 8px;
  padding: 13px 12px;
  border: 1px solid var(--bomaos-gray-4);
  border-radius: 12px;
  background: var(--bomaos-gray-1);
  color: var(--bomaos-text-color);

  &.is-active {
    border-color: var(--bomaos-color-primary);
    background: var(--bomaos-color-2);
    color: var(--bomaos-color-primary);
  }

  :deep(.van-cell__title) {
    color: inherit;
    font-size: 14px;
    font-weight: 500;
  }
}

.withdraw-type-sheet__cancel {
  padding: 4px 16px calc(12px + env(safe-area-inset-bottom));
}

.withdraw-type-cancel-btn {
  height: 42px;
  border: 1px solid var(--bomaos-gray-4);
  border-radius: 12px;
  background: var(--bomaos-gray-1);
  color: var(--bomaos-text-color-2);
  font-family: inherit;
  font-size: 14px;
}
</style>
