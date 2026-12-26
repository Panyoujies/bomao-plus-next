<template>
  <van-popup
      teleport="body"
      v-model:show="popupVisible"
      position="bottom"
      round
      safe-area-inset-bottom
      class="transfer-popup"
      :style="{ backgroundColor: 'var(--bomaos-background-color)' }"
  >
    <div class="transfer-sheet">
      <div class="transfer-sheet__handle" aria-hidden="true"></div>
      <button
          type="button"
          class="transfer-close"
          aria-label="关闭"
          @click="beforeClose"
      >
        <van-icon name="cross"/>
      </button>

      <div class="transfer-header">
        <div class="transfer-header__icon" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor"
               stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
            <path d="M4 8h14M14 4l4 4-4 4"/>
            <path d="M20 16H6M10 12l-4 4 4 4"/>
          </svg>
        </div>
        <div class="transfer-header__text">
          <h3>划转砖石到余额</h3>
          <p>砖石与余额 1:1 划转，提交后自动完成</p>
        </div>
      </div>

      <div class="transfer-body">
        <div class="transfer-balance-card">
          <div>
            <span class="transfer-balance-card__label">可划转砖石</span>
            <div class="transfer-balance-card__value">
              {{ formatAmount(maxTransfer) }}<small>砖石</small>
            </div>
          </div>
          <button
              type="button"
              class="transfer-all-btn"
              :disabled="maxTransfer <= 0"
              @click="fillAll"
          >
            全部划转
          </button>
        </div>

        <van-form class="transfer-form" @submit="onSubmit">
          <div class="transfer-field">
            <label class="transfer-label">
              划转砖石<span class="transfer-required">*</span>
            </label>
            <van-field
                v-model="moneyInput"
                name="money"
                type="number"
                inputmode="decimal"
                class="bomaos-vant-field"
                :border="false"
                placeholder="请输入要划转的砖石"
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
                <span class="transfer-unit">砖石</span>
              </template>
            </van-field>
            <div class="transfer-available">
              可用砖石：{{ formatAmount(maxTransfer) }} 砖石
            </div>
          </div>

          <div class="transfer-notice">
            <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor"
                 stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <circle cx="12" cy="12" r="9"/>
              <path d="M12 11v5M12 8h.01"/>
            </svg>
            <span>砖石与余额 1:1 划转，可将任意数量的砖石划转到账户余额，提交后自动完成。</span>
          </div>
        </van-form>
      </div>

      <div class="transfer-footer">
        <van-button
            block
            type="primary"
            native-type="button"
            class="transfer-submit"
            loading-text="正在划转中..."
            :loading="submitLoading"
            :disabled="submitLoading"
            @click="onSubmit"
        >
          确定划转
        </van-button>
      </div>
    </div>
  </van-popup>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { showNotify, showToast } from 'vant';
import { transferMoney } from '@/api/member/spread';
import type { TransferMoneyParam } from '@/api/member/spread/model';
import { storeToRefs } from 'pinia';
import { useMemberStore } from '~/store/useMemberStore';
import { formatAmount } from '~/utils/common-util';

const memberStore = useMemberStore();
const { info } = storeToRefs(memberStore);
const maxTransfer = computed(() => Number(info.value?.rebateAmount ?? 0));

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

/* 关闭按钮 */
const beforeClose = () => {
  updateVisible(false);
};

// 表单数据
const { form } = useFormData<TransferMoneyParam>({
  money: undefined
});
const moneyInput = ref<string>('');
const moneyError = ref<string>('');

const validateMoney = (): string => {
  const raw = String(moneyInput.value ?? '').trim();
  if (!raw || form.money === undefined || form.money === null) {
    return '请输入要划转的砖石';
  }
  const amount = Number(form.money);
  if (!Number.isFinite(amount) || amount <= 0) {
    return '划转砖石必须大于0';
  }
  if (amount > maxTransfer.value) {
    return '划转砖石不能超过可用砖石';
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

const fillAll = () => {
  if (!Number.isFinite(maxTransfer.value) || maxTransfer.value <= 0) return;
  form.money = maxTransfer.value;
  moneyInput.value = String(maxTransfer.value);
  moneyError.value = '';
};

/**
 * 提交按钮加载
 */
const submitLoading = ref<boolean>(false);

/* 提交需要划转的砖石 */
const onSubmit = () => {
  if (submitLoading.value) return;
  const error = validateMoney();
  if (error) {
    moneyError.value = error;
    showToast(error);
    return;
  }
  moneyError.value = '';
  submitLoading.value = true;
  transferMoney(form)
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
      form.money = undefined;
      moneyInput.value = '';
      moneyError.value = '';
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
.transfer-sheet {
  position: relative;
  display: flex;
  flex-direction: column;
  max-height: 88vh;
  overflow: hidden;
  background: var(--bomaos-background-color);
  color: var(--bomaos-text-color);
}

.transfer-sheet__handle {
  width: 36px;
  height: 4px;
  margin: 9px auto 0;
  border-radius: 999px;
  background: var(--bomaos-gray-5);
}

.transfer-close {
  position: absolute;
  top: 12px;
  right: 12px;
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

.transfer-header {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 14px 16px 0;
}

.transfer-header__icon {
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

.transfer-header__text {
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

.transfer-body {
  padding: 14px 16px 0;
  overflow-y: auto;
}

.transfer-balance-card {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 14px;
  border: 1px solid var(--bomaos-color-primary-border);
  border-radius: 14px;
  background: var(--bomaos-color-2);
}

.transfer-balance-card__label {
  color: var(--bomaos-text-color-2);
  font-size: 11px;
  line-height: 1.4;
}

.transfer-balance-card__value {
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

.transfer-all-btn {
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

.transfer-form {
  margin-top: 14px;
}

.transfer-field {
  margin-bottom: 12px;
}

.transfer-label {
  display: flex;
  align-items: center;
  gap: 3px;
  margin-bottom: 7px;
  color: var(--bomaos-text-color);
  font-size: 13px;
  font-weight: 600;
  line-height: 1.4;
}

.transfer-required {
  color: var(--bomaos-color-danger);
}

.transfer-unit {
  color: var(--bomaos-text-color-2);
  font-size: 13px;
}

.transfer-available {
  margin-top: 8px;
  color: var(--bomaos-text-color-2);
  font-size: 11px;
  line-height: 1.4;
}

.transfer-notice {
  display: flex;
  align-items: flex-start;
  gap: 8px;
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

.transfer-footer {
  padding: 12px 16px calc(14px + env(safe-area-inset-bottom));
  border-top: var(--bomaos-border-color);
  background: var(--bomaos-background-color);
}

.transfer-submit {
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
</style>
