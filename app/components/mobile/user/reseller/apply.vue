<script setup lang="ts">
import { computed, ref } from 'vue';
import { showNotify } from 'vant';
import { applyReseller } from '~/api/reseller';
import type { ResellerProfileSnapshot } from '~/api/reseller/model';
import { formatResellerTime } from '~/utils/reseller';

const props = defineProps<{
  snapshot: ResellerProfileSnapshot | null;
}>();

const emit = defineEmits<{
  (e: 'refresh'): void;
}>();

const reason = ref('');
const submitting = ref(false);

const profile = computed(() => props.snapshot?.profile);
const status = computed(() => profile.value?.status || '');
const active = computed(() => status.value === 'active');
const pending = computed(() => status.value === 'pending_review');
const rejected = computed(() => status.value === 'rejected');
const disabled = computed(() => status.value === 'disabled');
const canApply = computed(
  () =>
    !!props.snapshot?.enabled &&
    !!props.snapshot?.canApply &&
    !pending.value &&
    !active.value &&
    !disabled.value
);

const steps = computed(() => {
  const submitted = !!profile.value;
  return [
    {
      label: '提交申请',
      state: submitted ? 'done' : 'current'
    },
    {
      label: rejected.value ? '审核未通过' : '平台审核',
      state: active.value
        ? 'done'
        : pending.value
          ? 'current'
          : rejected.value
            ? 'failed'
            : 'pending'
    },
    {
      label: '开通分销站',
      state: active.value ? 'done' : 'pending'
    }
  ];
});

const submit = async () => {
  if (!canApply.value || submitting.value) return;
  submitting.value = true;
  try {
    await applyReseller(reason.value.trim());
    showNotify({ type: 'success', message: '申请已提交，请等待平台审核' });
    reason.value = '';
    emit('refresh');
  } catch (error: any) {
    showNotify({ type: 'warning', message: error?.message || '申请提交失败' });
  } finally {
    submitting.value = false;
  }
};
</script>

<template>
  <div class="reseller-apply">
    <section class="reseller-apply-status">
      <div class="reseller-apply-status__head">
        <div class="reseller-apply-status__icon" :class="status || 'none'">
          <svg v-if="active || pending || rejected || disabled" viewBox="0 0 24 24" width="24" height="24" fill="none"
               stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M12 3 5 6.5v5.2c0 4.3 2.8 8.2 7 9.3 4.2-1.1 7-5 7-9.3V6.5L12 3Z"/>
            <path v-if="active" d="m9 12 2 2 4-4"/>
            <path v-else-if="rejected" d="m9 9 6 6M15 9l-6 6"/>
            <path v-else-if="disabled" d="M12 8v4M12 16h.01"/>
            <path v-else d="M12 8v4M12 16h.01"/>
          </svg>
          <svg v-else viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2"
               stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M12 3 5 6.5v5.2c0 4.3 2.8 8.2 7 9.3 4.2-1.1 7-5 7-9.3V6.5L12 3Z"/>
            <path d="M12 8v8M8 12h8"/>
          </svg>
        </div>
        <div class="reseller-apply-status__text">
          <h2>
            {{ active ? '分销商身份已开通' : pending ? '入驻申请审核中' : rejected ? '入驻申请未通过' : disabled ? '分销商身份已停用' : '申请成为分销商' }}
          </h2>
          <p>
            {{ active ? '现在可以绑定域名、装修站点并配置商品价格。' : pending ? '平台会尽快处理你的申请，审核通过后即可开始经营分销站。' : rejected ? '你可以根据审核意见调整申请理由后重新提交。' : disabled ? '暂时无法经营分销站，如有疑问请联系平台客服。' : '提交申请并通过审核后，即可拥有独立域名、白标站点与专属定价能力。' }}
          </p>
        </div>
      </div>

      <div v-if="profile?.reviewedAt" class="reseller-apply-status__meta">
        审核时间：{{ formatResellerTime(profile.reviewedAt) }}
      </div>

      <div class="reseller-apply-steps">
        <template v-for="(step, index) in steps" :key="index">
          <div class="reseller-step" :class="step.state">
            <div class="reseller-step__node">
              {{ step.state === 'done' ? '✓' : step.state === 'failed' ? '×' : index + 1 }}
            </div>
            <div class="reseller-step__label">{{ step.label }}</div>
          </div>
          <div
              v-if="index < steps.length - 1"
              class="reseller-step-line"
              :class="{ done: step.state === 'done' }"
          />
        </template>
      </div>
    </section>

    <section v-if="rejected && profile?.rejectReason" class="reseller-reject-card">
      <div class="reseller-reject-card__title">
        <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2"
             stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <circle cx="12" cy="12" r="9"/>
          <path d="M12 8v5M12 16h.01"/>
        </svg>
        审核未通过
      </div>
      <p>{{ profile.rejectReason }}</p>
    </section>

    <section v-if="pending && profile?.applyReason" class="reseller-card">
      <div class="reseller-card__title">
        <span class="reseller-card__bar"/>
        <span>申请理由</span>
      </div>
      <p class="reseller-apply-reason">{{ profile.applyReason }}</p>
    </section>

    <section v-else-if="active" class="reseller-card">
      <div class="reseller-apply-done">
        <div class="reseller-apply-done__icon">✓</div>
        <div class="reseller-apply-done__title">分销商身份已开通</div>
        <p>返回分销中心即可管理你的域名、站点与商品定价。</p>
      </div>
    </section>

    <section v-else-if="disabled" class="reseller-card">
      <div class="reseller-apply-done">
        <div class="reseller-apply-done__icon is-muted">!</div>
        <div class="reseller-apply-done__title">暂不能提交申请</div>
        <p>你的分销商身份已被停用，如有疑问请联系平台客服。</p>
      </div>
    </section>

    <section v-else-if="canApply" class="reseller-card">
      <div class="reseller-card__title">
        <span class="reseller-card__bar"/>
        <span>{{ rejected ? '重新提交申请' : '填写申请理由' }}</span>
      </div>
      <p class="reseller-card__desc">请填写申请理由，便于平台了解你的经营计划</p>
      <van-field
          v-model="reason"
          class="bomaos-vant-field bomaos-vant-field--textarea"
          :border="false"
          type="textarea"
          rows="5"
          maxlength="500"
          show-word-limit
          :disabled="submitting"
          placeholder="例如：我有稳定的客户渠道，希望开设独立分销站销售平台商品。"
      />
      <div class="reseller-apply-actions">
        <span>提交后将进入平台审核</span>
        <van-button
            round
            type="primary"
            class="reseller-apply-submit-btn"
            :loading="submitting"
            :disabled="submitting"
            @click="submit"
        >
          提交申请
        </van-button>
      </div>
    </section>

    <section v-else class="reseller-card">
      <div class="reseller-apply-done">
        <div class="reseller-apply-done__icon is-muted">!</div>
        <div class="reseller-apply-done__title">当前暂不能提交分销商申请</div>
        <p>请稍后再试，或联系平台管理员了解详情。</p>
      </div>
    </section>
  </div>
</template>

<style scoped lang="less">
.reseller-apply {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.reseller-apply-status,
.reseller-card,
.reseller-reject-card {
  box-sizing: border-box;
  padding: 14px;
  border: var(--bomaos-border-color);
  border-radius: 16px;
  background: var(--bomaos-background-color);
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.03);
}

.reseller-apply-status__head {
  display: flex;
  align-items: flex-start;
  gap: 12px;
}

.reseller-apply-status__icon {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 46px;
  height: 46px;
  border-radius: 14px;
  background: var(--bomaos-color-2);
  color: var(--bomaos-color-primary);

  &.pending_review {
    background: rgba(250, 173, 20, 0.14);
    color: #d48806;
  }

  &.rejected {
    background: rgba(255, 77, 79, 0.12);
    color: #d03050;
  }

  &.disabled {
    background: var(--bomaos-gray-2);
    color: var(--bomaos-text-color-2);
  }
}

.reseller-apply-status__text {
  flex: 1;
  min-width: 0;

  h2 {
    margin: 0;
    color: var(--bomaos-color-dark);
    font-size: 16px;
    font-weight: 700;
    line-height: 1.4;
  }

  p {
    margin: 5px 0 0;
    color: var(--bomaos-text-color-2);
    font-size: 12px;
    line-height: 1.65;
  }
}

.reseller-apply-status__meta {
  margin-top: 9px;
  color: var(--bomaos-text-color-3);
  font-size: 11px;
}

.reseller-apply-steps {
  display: flex;
  align-items: flex-start;
  margin-top: 16px;
  padding-top: 14px;
  border-top: var(--bomaos-border-color);
}

.reseller-step {
  width: 76px;
  flex: none;
  text-align: center;
}

.reseller-step__node {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  margin: 0 auto;
  border: 1px solid transparent;
  border-radius: 50%;
  background: var(--bomaos-gray-2);
  color: var(--bomaos-text-color-2);
  font-size: 12px;
  font-weight: 700;
}

.reseller-step__label {
  margin-top: 6px;
  color: var(--bomaos-text-color-2);
  font-size: 11px;
  line-height: 1.35;
}

.reseller-step.done .reseller-step__node {
  background: var(--bomaos-color-primary);
  color: #fff;
  box-shadow: 0 0 0 3px var(--bomaos-color-2);
}

.reseller-step.done .reseller-step__label {
  color: var(--bomaos-text-color);
  font-weight: 500;
}

.reseller-step.current .reseller-step__node {
  border-color: var(--bomaos-color-primary-border);
  background: var(--bomaos-color-2);
  color: var(--bomaos-color-primary);
}

.reseller-step.current .reseller-step__label {
  color: var(--bomaos-color-primary);
  font-weight: 600;
}

.reseller-step.failed .reseller-step__node {
  border-color: rgba(255, 77, 79, 0.4);
  background: rgba(255, 77, 79, 0.1);
  color: #d03050;
}

.reseller-step.failed .reseller-step__label {
  color: #d03050;
}

.reseller-step-line {
  flex: 1;
  height: 2px;
  margin-top: 13px;
  border-radius: 1px;
  background: var(--bomaos-gray-3);

  &.done {
    background: var(--bomaos-color-primary);
  }
}

.reseller-reject-card {
  border-color: rgba(255, 77, 79, 0.28);
  background: color-mix(in srgb, #d03050 6%, var(--bomaos-background-color));
}

.reseller-reject-card__title {
  display: flex;
  align-items: center;
  gap: 5px;
  color: #d03050;
  font-size: 13px;
  font-weight: 600;
}

.reseller-reject-card p {
  margin: 6px 0 0;
  color: var(--bomaos-text-color-2);
  font-size: 12px;
  line-height: 1.65;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.reseller-card__title {
  display: flex;
  align-items: center;
  gap: 6px;
  color: var(--bomaos-color-dark);
  font-size: 14px;
  font-weight: 600;
}

.reseller-card__bar {
  width: 3px;
  height: 14px;
  border-radius: 999px;
  background: var(--bomaos-color-primary);
}

.reseller-card__desc {
  margin: 6px 0 11px;
  color: var(--bomaos-text-color-2);
  font-size: 12px;
  line-height: 1.55;
}

.reseller-apply-reason {
  margin: 9px 0 0;
  padding: 10px 11px;
  border-radius: 10px;
  background: var(--bomaos-gray-1);
  color: var(--bomaos-text-color);
  font-size: 13px;
  line-height: 1.7;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.reseller-apply-actions {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-top: 12px;

  > span {
    color: var(--bomaos-text-color-3);
    font-size: 11px;
  }
}

.reseller-apply-submit-btn {
  min-width: 112px;
  height: 38px;
  font-family: inherit;
  font-size: 13px;
  font-weight: 600;
}

.reseller-apply-done {
  padding: 10px 4px;
  text-align: center;

  p {
    margin: 6px 0 0;
    color: var(--bomaos-text-color-2);
    font-size: 12px;
    line-height: 1.6;
  }
}

.reseller-apply-done__icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  margin: 0 auto 9px;
  border-radius: 50%;
  background: rgba(24, 160, 88, 0.12);
  color: #18a058;
  font-size: 20px;
  font-weight: 700;

  &.is-muted {
    background: var(--bomaos-gray-2);
    color: var(--bomaos-text-color-2);
  }
}

.reseller-apply-done__title {
  color: var(--bomaos-color-dark);
  font-size: 15px;
  font-weight: 600;
}
</style>
