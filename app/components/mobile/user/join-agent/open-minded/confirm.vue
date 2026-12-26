<script setup lang="ts">
import type { AgentPackage } from '~/api/marketing/agent-package/model';
import { formatAmount } from '~/utils/common-util';

const emit = defineEmits<{
  (e: 'done'): void;
  (e: 'update:visible', visible: boolean): void;
}>();

const props = defineProps<{
  // 弹窗是否打开
  visible: boolean;
  agentPackage: AgentPackage;
}>();

const popupVisible = computed({
  get: () => props.visible,
  set: (value: boolean) => updateVisible(value)
});

/* 更新visible */
const updateVisible = (value: boolean) => {
  emit('update:visible', value);
};

/* 更新visible */
const onDone = () => {
  emit('done');
  emit('update:visible', false);
};
</script>

<template>
  <van-popup
      teleport="body"
      v-model:show="popupVisible"
      position="bottom"
      round
      safe-area-inset-bottom
      :close-on-click-overlay="true"
      class="member-confirm-popup"
      :style="{ backgroundColor: 'var(--bomaos-background-color)' }"
  >
    <div class="member-confirm">
      <div class="member-confirm__handle" aria-hidden="true"></div>
      <button
          type="button"
          class="member-confirm__close"
          aria-label="关闭"
          @click="updateVisible(false)"
      >
        <van-icon name="cross"/>
      </button>

      <div class="member-confirm__icon" aria-hidden="true">
        <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor"
             stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
          <path d="M4 8.5 8.5 12 12 5l3.5 7L20 8.5l-1.6 9.2H5.6L4 8.5Z"/>
          <path d="M6 20h12"/>
        </svg>
      </div>
      <h3 class="member-confirm__title">确认开通会员</h3>
      <p class="member-confirm__desc">开通后将立即生效，畅享全部会员权益</p>

      <div class="member-confirm__card">
        <div class="member-confirm__row">
          <span class="member-confirm__label">会员套餐</span>
          <strong class="member-confirm__value">
            {{ agentPackage?.packageName || '-' }}
          </strong>
        </div>
        <div v-if="Number(agentPackage?.billingCycleDays || 0) > 0" class="member-confirm__row">
          <span class="member-confirm__label">会员时长</span>
          <strong class="member-confirm__value">{{ agentPackage.billingCycleDays }} 天</strong>
        </div>
        <div class="member-confirm__row member-confirm__row--price">
          <span class="member-confirm__label">应付金额</span>
          <strong class="member-confirm__price">
            {{ formatAmount(agentPackage?.price) }}<small>金额</small>
          </strong>
        </div>
      </div>

      <div class="member-confirm__actions">
        <van-button
            block
            round
            class="member-confirm__cancel"
            @click="updateVisible(false)"
        >
          再想想
        </van-button>
        <van-button
            block
            round
            type="primary"
            class="member-confirm__submit"
            @click="onDone"
        >
          确认开通
        </van-button>
      </div>
    </div>
  </van-popup>
</template>

<style scoped lang="less">
.member-confirm {
  position: relative;
  box-sizing: border-box;
  padding: 0 18px 18px;
  background: var(--bomaos-background-color);
  color: var(--bomaos-text-color);
}

.member-confirm__handle {
  width: 36px;
  height: 4px;
  margin: 9px auto 0;
  border-radius: 999px;
  background: var(--bomaos-gray-5);
}

.member-confirm__close {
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

.member-confirm__icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 52px;
  height: 52px;
  margin: 16px auto 0;
  border-radius: 16px;
  background: var(--bomaos-color-1);
  color: var(--bomaos-color-primary);
}

.member-confirm__title {
  margin: 12px 0 0;
  color: var(--bomaos-text-color);
  font-size: 18px;
  font-weight: 700;
  line-height: 1.4;
  text-align: center;
}

.member-confirm__desc {
  margin: 5px 0 0;
  color: var(--bomaos-text-color-2);
  font-size: 12px;
  line-height: 1.5;
  text-align: center;
}

.member-confirm__card {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-top: 16px;
  padding: 14px;
  border: var(--bomaos-border-color);
  border-radius: 14px;
  background: var(--bomaos-gray-1);
}

.member-confirm__row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  font-size: 13px;
  line-height: 1.45;
}

.member-confirm__label {
  color: var(--bomaos-text-color-2);
  flex-shrink: 0;
}

.member-confirm__value {
  overflow: hidden;
  color: var(--bomaos-text-color);
  font-weight: 600;
  text-align: right;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.member-confirm__row--price {
  padding-top: 10px;
  border-top: var(--bomaos-border-color);
}

.member-confirm__price {
  color: var(--bomaos-color-primary);
  font-size: 22px;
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

.member-confirm__actions {
  display: flex;
  gap: 10px;
  margin-top: 16px;
}

.member-confirm__cancel {
  flex: 1;
  height: 44px;
  border: var(--bomaos-border-color);
  border-radius: 12px;
  background: var(--bomaos-gray-1);
  color: var(--bomaos-text-color);
  font-family: inherit;
  font-size: 14px;
  font-weight: 500;
}

.member-confirm__submit {
  flex: 1.4;
  height: 44px;
  border: 0;
  border-radius: 12px;
  background: linear-gradient(135deg, var(--bg-gradient-from) 0%, var(--bg-gradient-to) 100%);
  color: #fff;
  font-family: inherit;
  font-size: 14px;
  font-weight: 600;
  box-shadow: 0 8px 18px -10px color-mix(in srgb, var(--bg-gradient-from) 75%, transparent);
}
</style>
