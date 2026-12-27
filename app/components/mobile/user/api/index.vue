<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { showConfirmDialog, showNotify } from 'vant';
import {
  applyApiCredential,
  getMyApiCredential,
  regenerateApiCredential,
  updateMyApiCredentialStatus
} from '~/api/integration';
import type {
  ApiCredential,
  MyCredentialResult
} from '~/api/integration/model';
import apiDocMarkdown from '~/components/common/integration/api-doc.md?raw';
import { copyToClip } from '~/utils/copy';

const runtimeConfig = useRuntimeConfig();
const requestURL = useRequestURL();
const token = useCookie('token');

const submitting = ref(false);
const revealedSecret = ref('');
const secretVisible = ref(false);
const loadFailed = useState<boolean>('integration-api-credential-mobile-failed', () => false);

const notify = (type: 'success' | 'warning' | 'danger' | 'primary', message: string) => {
  showNotify({ type, message });
};

const {
  data,
  pending: loading,
  refresh
} = await useAsyncData(
  'integration_api_credential_mobile',
  async (): Promise<MyCredentialResult | null> => {
    if (process.server && !token.value) {
      return null;
    }
    try {
      const result = await getMyApiCredential();
      loadFailed.value = false;
      return result;
    } catch (error: any) {
      loadFailed.value = true;
      if (process.client) {
        notify('danger', error?.message || 'API 凭证加载失败');
      }
      return null;
    }
  },
  { default: () => null }
);

const reload = async () => {
  loadFailed.value = false;
  await refresh();
};

const credential = computed<ApiCredential | null>(
  () => data.value?.credential || null
);
const status = computed(() => credential.value?.status || '');
const isApproved = computed(() => status.value === 'approved');
const isPending = computed(() => status.value === 'pending_review');
const isRejected = computed(() => status.value === 'rejected');
const isEnabled = computed(() => credential.value?.isActive === 1);

const statusMeta = computed<{ label: string; tone: 'success' | 'warning' | 'danger' | 'default' }>(() => {
  switch (status.value) {
    case 'approved':
      return { label: '已开通', tone: 'success' };
    case 'pending_review':
      return { label: '待审核', tone: 'warning' };
    case 'rejected':
      return { label: '已拒绝', tone: 'danger' };
    default:
      return { label: '未开通', tone: 'default' };
  }
});

const apiOrigin = computed(() => {
  const raw = String(runtimeConfig.public.apiBaseLocalUrl || '').trim();
  try {
    return new URL(raw || '/', requestURL.origin).origin;
  } catch {
    return requestURL.origin;
  }
});

const formatTime = (value?: string) => {
  if (!value) {
    return '-';
  }
  return String(value).replace('T', ' ').slice(0, 19);
};
const createdAt = computed(() => formatTime(credential.value?.createTime));
const approvedAt = computed(() => formatTime(credential.value?.approvedAt));
const lastUsedAt = computed(() => formatTime(credential.value?.lastUsedAt));

const showSecret = (secret: string) => {
  revealedSecret.value = secret;
  secretVisible.value = true;
};

const apply = async () => {
  if (submitting.value) {
    return;
  }
  submitting.value = true;
  try {
    const result = await applyApiCredential();
    data.value = {
      opened: true,
      canApply: false,
      credential: result.credential
    };
    showSecret(result.apiSecret);
    notify(
      'success',
      result.credential?.status === 'pending_review'
        ? '申请已提交，请等待平台审核'
        : '申请已提交'
    );
  } catch (error: any) {
    notify('warning', error?.message || '申请失败');
  } finally {
    submitting.value = false;
  }
};

const confirmRegenerate = () => {
  if (submitting.value || !credential.value) {
    return;
  }
  showConfirmDialog({
    title: '重置 API 密钥',
    message: '重置后旧的 API Key 和 Secret 会立即失效，新凭证需要重新审核。确定继续？',
    confirmButtonText: '确定重置',
    cancelButtonText: '取消',
    confirmButtonColor: '#ee0a24'
  })
    .then(async () => {
      submitting.value = true;
      try {
        const result = await regenerateApiCredential();
        data.value = {
          opened: true,
          canApply: false,
          credential: result.credential
        };
        showSecret(result.apiSecret);
        notify('success', '凭证已重置，等待重新审核');
      } catch (error: any) {
        notify('warning', error?.message || '重置失败');
      } finally {
        submitting.value = false;
      }
    })
    .catch(() => {});
};

const toggleEnabled = async (value: boolean) => {
  if (submitting.value) {
    return;
  }
  submitting.value = true;
  try {
    const result = await updateMyApiCredentialStatus(value);
    if (credential.value) {
      credential.value.isActive = value ? 1 : 0;
    }
    notify('success', result || '操作成功');
  } catch (error: any) {
    notify('warning', error?.message || '操作失败');
    refresh();
  } finally {
    submitting.value = false;
  }
};

const copy = async (value?: string) => {
  if (!value) {
    return;
  }
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(value);
    } else {
      await copyToClip(value);
    }
    notify('success', '已复制');
  } catch {
    notify('warning', '复制失败，请长按手动复制');
  }
};

onMounted(() => {
  if (!data.value) {
    refresh();
  }
});
</script>

<template>
  <div class="mobile-api-page">
    <section class="api-hero">
      <svg class="api-hero__watermark" viewBox="0 0 120 120" fill="none" aria-hidden="true">
        <path d="M60 18 102 60 60 102 18 60 60 18Z" stroke="currentColor" stroke-width="7"/>
        <path d="M18 60h84M60 18v84" stroke="currentColor" stroke-width="5" opacity=".7"/>
        <circle cx="60" cy="60" r="14" fill="currentColor"/>
      </svg>

      <div class="api-hero__top">
        <span class="api-hero__eyebrow">
          <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor"
               stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M15 5 12 2 9 5M19 15l3-3-3-3M9 19l3 3 3-3M5 9l-3 3 3 3"/>
            <path d="M12 12h.01"/>
          </svg>
          OPEN API
        </span>
        <span class="api-status-pill" :class="`is-${statusMeta.tone}`">{{ statusMeta.label }}</span>
      </div>

      <h1 class="api-hero__title">API 对接</h1>
      <p class="api-hero__desc">
        将本站作为上游接入你的商城系统，自动使用会员余额下单并接收交付回调。
      </p>

      <div class="api-hero__meta">
        <div class="api-hero__meta-item">
          <span>接口状态</span>
          <strong>
            {{ credential
              ? (isApproved ? (isEnabled ? '已启用' : '已停用') : statusMeta.label)
              : '未开通' }}
          </strong>
        </div>
        <div class="api-hero__meta-item">
          <span>API 地址</span>
          <strong class="api-hero__origin">{{ apiOrigin || '当前站点' }}</strong>
        </div>
      </div>
    </section>

    <n-spin :show="loading">
      <section v-if="revealedSecret && secretVisible" class="api-secret-card">
        <div class="api-secret-card__head">
          <span class="api-secret-card__icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor"
                 stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M12 3 4 6v6c0 4.5 3.2 8 8 9 4.8-1 8-4.5 8-9V6l-8-3Z"/>
              <path d="M12 8v5M12 16h.01"/>
            </svg>
          </span>
          <div class="api-secret-card__text">
            <strong>请立即保存 API Secret</strong>
            <p>关闭后无法再次查看，请妥善保存到安全的位置</p>
          </div>
          <button type="button" class="api-secret-card__close" @click="secretVisible = false">
            知道了
          </button>
        </div>
        <div class="api-secret-box">
          <code>{{ revealedSecret }}</code>
        </div>
        <button type="button" class="api-btn api-btn--warning" @click="copy(revealedSecret)">
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor"
               stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <rect x="8" y="8" width="11" height="12" rx="2"/>
            <path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>
          </svg>
          复制 Secret
        </button>
      </section>

      <section v-if="loadFailed && !loading" class="api-card api-state-card">
        <div class="api-state-card__icon is-danger" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor"
               stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
            <circle cx="12" cy="12" r="9"/>
            <path d="M12 8v5M12 16h.01"/>
          </svg>
        </div>
        <h2 class="api-state-card__title">API 凭证加载失败</h2>
        <p class="api-state-card__desc">请检查网络连接后重试，当前不会展示申请入口。</p>
        <button type="button" class="api-btn api-btn--primary" :disabled="loading" @click="reload">
          重新加载
        </button>
      </section>

      <section v-else-if="!credential" class="api-card api-onboarding-card">
        <div class="api-onboarding-card__head">
          <div class="api-state-card__icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor"
                 stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
              <path d="M15 5 12 2 9 5M19 15l3-3-3-3M9 19l3 3 3-3M5 9l-3 3 3 3"/>
              <path d="M12 12h.01"/>
            </svg>
          </div>
          <div>
            <h2 class="api-state-card__title">还没有 API 凭证</h2>
            <p class="api-state-card__desc">
              开通后即可使用签名接口拉取商品、创建订单，并通过回调接收发货结果。申请需要平台管理员审核。
            </p>
          </div>
        </div>

        <div class="api-steps">
          <div class="api-step">
            <span class="api-step__num">1</span>
            <div>
              <strong>提交申请</strong>
              <p>开通报备，生成专属 API Key</p>
            </div>
          </div>
          <div class="api-step">
            <span class="api-step__num">2</span>
            <div>
              <strong>平台审核</strong>
              <p>审核通过后接口自动生效</p>
            </div>
          </div>
          <div class="api-step">
            <span class="api-step__num">3</span>
            <div>
              <strong>启用对接</strong>
              <p>按接口说明签名调用即可</p>
            </div>
          </div>
        </div>

        <button type="button" class="api-btn api-btn--primary api-btn--large" :disabled="submitting" @click="apply">
          <span v-if="submitting" class="api-btn__spinner" aria-hidden="true"/>
          {{ submitting ? '正在提交申请...' : '申请 API 凭证' }}
        </button>
      </section>

      <template v-else>
        <section v-if="isRejected" class="api-card api-notice-card is-danger">
          <span class="api-notice-card__icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor"
                 stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <circle cx="12" cy="12" r="9"/>
              <path d="m9 9 6 6M15 9l-6 6"/>
            </svg>
          </span>
          <div class="api-notice-card__body">
            <strong>申请被拒绝</strong>
            <p>{{ credential.rejectReason || '未填写拒绝原因' }}</p>
            <button type="button" class="api-btn api-btn--danger api-btn--small" :disabled="submitting" @click="apply">
              {{ submitting ? '提交中...' : '重新申请' }}
            </button>
          </div>
        </section>
        <section v-else-if="isPending" class="api-notice-card is-warning">
          <span class="api-notice-card__icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor"
                 stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <circle cx="12" cy="12" r="9"/>
              <path d="M12 7.5V12l3 1.8"/>
            </svg>
          </span>
          <div class="api-notice-card__body">
            <strong>等待平台审核</strong>
            <p>凭证正在等待平台审核，审核通过后接口自动生效。</p>
          </div>
        </section>
        <section v-else-if="isApproved && !isEnabled" class="api-notice-card is-warning">
          <span class="api-notice-card__icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor"
                 stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <circle cx="12" cy="12" r="9"/>
              <path d="M12 11v5M12 8h.01"/>
            </svg>
          </span>
          <div class="api-notice-card__body">
            <strong>接口已停用</strong>
            <p>下游请求会被拒绝，可在下方重新启用。</p>
          </div>
        </section>

        <section class="api-card api-credential-card">
          <div class="api-card__head">
            <div class="api-card__title">
              <span class="api-card__bar"/>
              <span>我的凭证</span>
            </div>
            <span class="api-status-pill" :class="`is-${statusMeta.tone}`">{{ statusMeta.label }}</span>
          </div>

          <div v-if="isApproved" class="api-switch-row">
            <div class="api-switch-row__text">
              <strong>接口开关</strong>
              <p>{{ isEnabled ? '接口运行中，下游可正常调用' : '接口已停用，重新启用后恢复调用' }}</p>
            </div>
            <van-switch
                :model-value="isEnabled"
                :loading="submitting"
                :disabled="submitting"
                size="22px"
                active-color="var(--bomaos-color-primary)"
                @update:model-value="(value) => toggleEnabled(Boolean(value))"
            />
          </div>

          <div class="api-field">
            <div class="api-field__label">
              <span>API Key</span>
              <button type="button" class="api-copy-btn" @click="copy(credential.apiKey)">
                <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor"
                     stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <rect x="8" y="8" width="11" height="12" rx="2"/>
                  <path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>
                </svg>
                复制
              </button>
            </div>
            <div class="api-value-box is-mono">{{ credential.apiKey || '-' }}</div>
          </div>

          <div class="api-field">
            <div class="api-field__label">
              <span>API 地址</span>
              <button type="button" class="api-copy-btn" @click="copy(apiOrigin)">
                <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor"
                     stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <rect x="8" y="8" width="11" height="12" rx="2"/>
                  <path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>
                </svg>
                复制
              </button>
            </div>
            <div class="api-value-box is-mono">{{ apiOrigin || '当前站点' }}</div>
          </div>

          <div class="api-meta-grid">
            <div class="api-meta-cell">
              <span>申请时间</span>
              <strong>{{ createdAt }}</strong>
            </div>
            <div v-if="credential.approvedAt" class="api-meta-cell">
              <span>审核通过</span>
              <strong>{{ approvedAt }}</strong>
            </div>
            <div v-if="credential.lastUsedAt" class="api-meta-cell">
              <span>最近调用</span>
              <strong>{{ lastUsedAt }}</strong>
            </div>
          </div>

          <button
              v-if="!isRejected"
              type="button"
              class="api-btn api-btn--ghost api-btn--full"
              :disabled="submitting"
              @click="confirmRegenerate"
          >
            <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor"
                 stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M20 11a8 8 0 1 0-2.3 5.7"/>
              <path d="M20 5v6h-6"/>
            </svg>
            重置 API 密钥
          </button>
        </section>
      </template>

      <section class="api-card api-doc-card">
        <div class="api-card__head">
          <div class="api-card__title">
            <span class="api-card__bar"/>
            <span>接口说明</span>
          </div>
          <span class="api-card__hint">签名与接口文档</span>
        </div>
        <div class="api-doc">
          <common-view-md :content="apiDocMarkdown" />
        </div>
      </section>
    </n-spin>
  </div>
</template>

<style scoped lang="less">
.mobile-api-page {
  box-sizing: border-box;
  min-height: 100%;
  padding: 12px 15px 24px;
  background: var(--bomaos-back);
}

.api-hero {
  position: relative;
  overflow: hidden;
  box-sizing: border-box;
  padding: 16px;
  margin-bottom: 12px;
  border-radius: 20px;
  background: linear-gradient(135deg, var(--bg-gradient-from) 0%, var(--bg-gradient-to) 100%);
  box-shadow: 0 12px 28px -16px color-mix(in srgb, var(--bg-gradient-from) 75%, transparent);
  color: #fff;

  &::before,
  &::after {
    content: "";
    position: absolute;
    border-radius: 50%;
    pointer-events: none;
  }

  &::before {
    top: -74px;
    right: -48px;
    width: 176px;
    height: 176px;
    background: rgba(255, 255, 255, 0.09);
  }

  &::after {
    left: -46px;
    bottom: -82px;
    width: 156px;
    height: 156px;
    background: rgba(255, 255, 255, 0.06);
  }
}

.api-hero__watermark {
  position: absolute;
  right: -8px;
  bottom: -20px;
  width: 124px;
  height: 124px;
  color: #fff;
  opacity: 0.11;
  pointer-events: none;
  transform: rotate(-8deg);
}

.api-hero__top {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.api-hero__eyebrow {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 10px;
  border: 1px solid rgba(255, 255, 255, 0.18);
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.14);
  color: rgba(255, 255, 255, 0.94);
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.6px;
  line-height: 1.4;
}

.api-hero__title {
  position: relative;
  z-index: 1;
  margin: 14px 0 0;
  color: #fff;
  font-size: 22px;
  font-weight: 700;
  line-height: 1.35;
}

.api-hero__desc {
  position: relative;
  z-index: 1;
  margin: 6px 0 0;
  max-width: 90%;
  color: rgba(255, 255, 255, 0.82);
  font-size: 12px;
  line-height: 1.65;
}

.api-hero__meta {
  position: relative;
  z-index: 1;
  display: flex;
  gap: 10px;
  margin-top: 14px;
}

.api-hero__meta-item {
  flex: 1;
  min-width: 0;
  padding: 9px 11px;
  border: 1px solid rgba(255, 255, 255, 0.16);
  border-radius: 12px;
  background: rgba(255, 255, 255, 0.12);

  span {
    display: block;
    color: rgba(255, 255, 255, 0.72);
    font-size: 10px;
    line-height: 1.4;
  }

  strong {
    display: block;
    margin-top: 3px;
    overflow: hidden;
    color: #fff;
    font-size: 12px;
    font-weight: 600;
    line-height: 1.4;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}

.api-hero__origin {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 11px !important;
}

.api-status-pill {
  display: inline-flex;
  flex: none;
  align-items: center;
  height: 24px;
  padding: 0 10px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 600;
  line-height: 1;
  white-space: nowrap;

  &.is-success {
    background: rgba(24, 160, 88, 0.14);
    color: #18a058;
  }

  &.is-warning {
    background: rgba(240, 160, 32, 0.16);
    color: #d97706;
  }

  &.is-danger {
    background: rgba(208, 48, 80, 0.14);
    color: #d03050;
  }

  &.is-default {
    background: var(--bomaos-gray-2);
    color: var(--bomaos-text-color-2);
  }
}

.api-hero .api-status-pill {
  border: 1px solid rgba(255, 255, 255, 0.2);
  background: rgba(255, 255, 255, 0.16);
  color: #fff;
}

.api-card {
  box-sizing: border-box;
  margin-bottom: 12px;
  padding: 14px;
  border: var(--bomaos-border-color);
  border-radius: 16px;
  background: var(--bomaos-background-color);
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.03);
}

.api-card__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 12px;
}

.api-card__title {
  display: flex;
  align-items: center;
  gap: 7px;
  color: var(--bomaos-text-color);
  font-size: 15px;
  font-weight: 700;
  line-height: 1.4;
}

.api-card__bar {
  width: 3px;
  height: 14px;
  border-radius: 999px;
  background: var(--bomaos-color-primary);
}

.api-card__hint {
  color: var(--bomaos-text-color-3);
  font-size: 11px;
}

.api-state-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 26px 18px 22px;
  text-align: center;
}

.api-state-card__icon {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 56px;
  height: 56px;
  border-radius: 18px;
  background: var(--bomaos-color-2);
  color: var(--bomaos-color-primary);

  &.is-danger {
    background: rgba(208, 48, 80, 0.1);
    color: #d03050;
  }
}

.api-state-card__title {
  margin: 0;
  color: var(--bomaos-text-color);
  font-size: 16px;
  font-weight: 700;
  line-height: 1.4;
}

.api-state-card__desc {
  margin: 6px 0 0;
  color: var(--bomaos-text-color-2);
  font-size: 12px;
  line-height: 1.7;
}

.api-state-card .api-btn {
  margin-top: 16px;
}

.api-onboarding-card__head {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  margin-bottom: 16px;

  .api-state-card__icon {
    width: 46px;
    height: 46px;
    border-radius: 14px;
  }

  .api-state-card__desc {
    text-align: left;
  }
}

.api-steps {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-bottom: 16px;
  padding: 12px;
  border-radius: 13px;
  background: var(--bomaos-gray-1);
}

.api-step {
  display: flex;
  align-items: flex-start;
  gap: 9px;

  strong {
    display: block;
    color: var(--bomaos-text-color);
    font-size: 13px;
    font-weight: 600;
    line-height: 1.4;
  }

  p {
    margin: 2px 0 0;
    color: var(--bomaos-text-color-3);
    font-size: 11px;
    line-height: 1.5;
  }
}

.api-step__num {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 20px;
  height: 20px;
  border-radius: 50%;
  background: var(--bomaos-color-2);
  color: var(--bomaos-color-primary);
  font-size: 11px;
  font-weight: 700;
  line-height: 1;
}

.api-secret-card {
  margin-bottom: 12px;
  padding: 14px;
  border: 1px solid rgba(240, 160, 32, 0.3);
  border-radius: 16px;
  background: rgba(240, 160, 32, 0.09);
}

.api-secret-card__head {
  display: flex;
  align-items: flex-start;
  gap: 9px;
}

.api-secret-card__icon {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border-radius: 10px;
  background: rgba(240, 160, 32, 0.16);
  color: #d97706;
}

.api-secret-card__text {
  flex: 1;
  min-width: 0;

  strong {
    display: block;
    color: #b26a00;
    font-size: 13px;
    font-weight: 600;
    line-height: 1.4;
  }

  p {
    margin: 2px 0 0;
    color: #a56716;
    font-size: 11px;
    line-height: 1.5;
  }
}

.api-secret-card__close {
  flex: none;
  height: 26px;
  padding: 0 9px;
  border: 0;
  border-radius: 999px;
  background: rgba(240, 160, 32, 0.18);
  color: #b26a00;
  font-family: inherit;
  font-size: 11px;
  font-weight: 500;
  cursor: pointer;
}

.api-secret-box {
  margin-top: 10px;
  padding: 10px 12px;
  border: 1px dashed rgba(240, 160, 32, 0.45);
  border-radius: 11px;
  background: var(--bomaos-background-color);
  color: var(--bomaos-text-color);
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 12px;
  line-height: 1.6;
  word-break: break-all;
}

.api-secret-card .api-btn {
  width: 100%;
  margin-top: 10px;
}

.api-notice-card {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  margin-bottom: 12px;
  padding: 12px 14px;
  border-radius: 14px;

  &.is-danger {
    border: 1px solid rgba(208, 48, 80, 0.24);
    background: rgba(208, 48, 80, 0.07);
    color: #d03050;
  }

  &.is-warning {
    border: 1px solid rgba(240, 160, 32, 0.26);
    background: rgba(240, 160, 32, 0.08);
    color: #d97706;
  }
}

.api-notice-card__icon {
  display: inline-flex;
  flex: none;
  margin-top: 1px;
}

.api-notice-card__body {
  flex: 1;
  min-width: 0;

  strong {
    display: block;
    color: var(--bomaos-text-color);
    font-size: 13px;
    font-weight: 600;
    line-height: 1.4;
  }

  p {
    margin: 3px 0 0;
    color: var(--bomaos-text-color-2);
    font-size: 12px;
    line-height: 1.6;
    overflow-wrap: anywhere;
  }
}

.api-switch-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 12px;
  padding: 11px 12px;
  border-radius: 12px;
  background: var(--bomaos-gray-1);
}

.api-switch-row__text {
  flex: 1;
  min-width: 0;

  strong {
    display: block;
    color: var(--bomaos-text-color);
    font-size: 13px;
    font-weight: 600;
    line-height: 1.4;
  }

  p {
    margin: 2px 0 0;
    color: var(--bomaos-text-color-3);
    font-size: 11px;
    line-height: 1.5;
  }
}

.api-field + .api-field {
  margin-top: 12px;
}

.api-field__label {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 6px;
  color: var(--bomaos-text-color-2);
  font-size: 12px;
  font-weight: 500;
}

.api-copy-btn {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  height: 24px;
  padding: 0 9px;
  border: 1px solid var(--bomaos-color-primary-border);
  border-radius: 999px;
  background: var(--bomaos-color-2);
  color: var(--bomaos-color-primary);
  font-family: inherit;
  font-size: 11px;
  font-weight: 500;
  line-height: 1;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
}

.api-value-box {
  padding: 10px 12px;
  border: var(--bomaos-border-color);
  border-radius: 11px;
  background: var(--bomaos-gray-1);
  color: var(--bomaos-text-color);
  font-size: 13px;
  line-height: 1.5;
  overflow-wrap: anywhere;

  &.is-mono {
    font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    font-size: 12px;
  }
}

.api-meta-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
  margin-top: 12px;
}

.api-meta-cell {
  padding: 9px 11px;
  border-radius: 11px;
  background: var(--bomaos-gray-1);

  span {
    display: block;
    color: var(--bomaos-text-color-3);
    font-size: 10px;
    line-height: 1.4;
  }

  strong {
    display: block;
    margin-top: 3px;
    overflow: hidden;
    color: var(--bomaos-text-color);
    font-size: 11px;
    font-weight: 600;
    line-height: 1.45;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}

.api-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  height: 40px;
  padding: 0 16px;
  border: 1px solid transparent;
  border-radius: 12px;
  font-family: inherit;
  font-size: 13px;
  font-weight: 600;
  line-height: 1;
  cursor: pointer;
  transition: opacity 0.15s ease, transform 0.15s ease;
  -webkit-tap-highlight-color: transparent;

  &:active:not(:disabled) {
    opacity: 0.86;
    transform: scale(0.99);
  }

  &:disabled {
    cursor: not-allowed;
    opacity: 0.6;
  }

  &--large {
    width: 100%;
    height: 46px;
    font-size: 14px;
  }

  &--full {
    width: 100%;
    margin-top: 14px;
  }

  &--small {
    height: 32px;
    margin-top: 9px;
    padding: 0 13px;
    border-radius: 999px;
    font-size: 12px;
  }

  &--primary {
    background: linear-gradient(135deg, var(--bg-gradient-from) 0%, var(--bg-gradient-to) 100%);
    box-shadow: 0 8px 18px -10px color-mix(in srgb, var(--bg-gradient-from) 75%, transparent);
    color: #fff;
  }

  &--warning {
    border-color: rgba(240, 160, 32, 0.3);
    background: rgba(240, 160, 32, 0.16);
    color: #b26a00;
  }

  &--danger {
    background: #d03050;
    color: #fff;
  }

  &--ghost {
    border-color: var(--bomaos-border-color);
    background: var(--bomaos-gray-1);
    color: var(--bomaos-text-color-2);
  }
}

.api-btn__spinner {
  width: 13px;
  height: 13px;
  border: 2px solid currentColor;
  border-right-color: transparent;
  border-radius: 50%;
  animation: api-spin 0.7s linear infinite;
}

.api-doc-card {
  margin-bottom: 0;
}

.api-doc {
  color: var(--bomaos-text-color-2);
  font-size: 13px;
  line-height: 1.8;
  overflow-wrap: anywhere;

  :deep(.markdown-body) {
    background: transparent;
    color: inherit;
    font-size: inherit;
    line-height: inherit;
    word-break: break-word;
  }

  :deep(.markdown-body > :first-child) {
    margin-top: 0;
  }

  :deep(.markdown-body > :last-child) {
    margin-bottom: 0;
  }

  :deep(.markdown-body h1),
  :deep(.markdown-body h2),
  :deep(.markdown-body h3),
  :deep(.markdown-body h4) {
    margin: 18px 0 8px;
    color: var(--bomaos-text-color);
    font-weight: 700;
    line-height: 1.45;
  }

  :deep(.markdown-body h1) {
    font-size: 17px;
  }

  :deep(.markdown-body h2) {
    font-size: 16px;
  }

  :deep(.markdown-body h3) {
    font-size: 14px;
  }

  :deep(.markdown-body h4) {
    font-size: 13px;
  }

  :deep(.markdown-body p) {
    margin: 8px 0;
  }

  :deep(.markdown-body ul),
  :deep(.markdown-body ol) {
    margin: 8px 0;
    padding-left: 18px;
  }

  :deep(.markdown-body li + li) {
    margin-top: 4px;
  }

  :deep(.markdown-body a) {
    color: var(--bomaos-color-primary);
  }

  :deep(.markdown-body code) {
    padding: 2px 5px;
    border-radius: 5px;
    background: var(--bomaos-color-2);
    color: var(--bomaos-color-primary-text);
    font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    font-size: 12px;
    word-break: break-all;
  }

  :deep(.markdown-body pre) {
    margin: 10px 0;
    padding: 11px 12px;
    overflow-x: auto;
    border: var(--bomaos-border-color);
    border-radius: 11px;
    background: var(--bomaos-gray-1);
    -webkit-overflow-scrolling: touch;

    code {
      padding: 0;
      background: transparent;
      color: var(--bomaos-text-color);
      font-size: 11px;
      line-height: 1.65;
      white-space: pre;
      word-break: normal;
    }
  }

  :deep(.markdown-body table) {
    display: block;
    width: 100%;
    margin: 10px 0;
    overflow-x: auto;
    border-collapse: collapse;
    font-size: 12px;
    -webkit-overflow-scrolling: touch;
  }

  :deep(.markdown-body th),
  :deep(.markdown-body td) {
    padding: 6px 9px;
    border: var(--bomaos-border-color);
    white-space: nowrap;
  }

  :deep(.markdown-body th) {
    background: var(--bomaos-gray-1);
    color: var(--bomaos-text-color);
    font-weight: 600;
  }

  :deep(.markdown-body blockquote) {
    margin: 10px 0;
    padding: 8px 11px;
    border-left: 3px solid var(--bomaos-color-primary);
    border-radius: 0 8px 8px 0;
    background: var(--bomaos-gray-1);
    color: var(--bomaos-text-color-2);
  }

  :deep(.markdown-body img) {
    max-width: 100%;
    height: auto;
    border-radius: 8px;
  }
}

@keyframes api-spin {
  to {
    transform: rotate(360deg);
  }
}

html.van-theme-dark .api-secret-card__text {
  strong {
    color: #f2c97d;
  }

  p {
    color: #d9b687;
  }
}

html.van-theme-dark .api-secret-card__close {
  background: rgba(240, 160, 32, 0.18);
  color: #f2c97d;
}
</style>
