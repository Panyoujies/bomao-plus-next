<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useDialog, useMessage } from 'naive-ui';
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
import apiDocMarkdown from './api-doc.md?raw';

const message = useMessage();
const dialog = useDialog();
const runtimeConfig = useRuntimeConfig();
const requestURL = useRequestURL();

const submitting = ref(false);
const revealedSecret = ref('');
const secretVisible = ref(false);
const token = useCookie('token');
// useAsyncData 的 handler 会吞掉异常并返回 null，需要单独记录失败状态，
// 否则接口异常会被误判为“还没有凭证”并显示申请按钮。
const loadFailed = useState<boolean>('integration-api-credential-failed', () => false);

// 凭证数据在 SSR 阶段一并取回，保证首屏 HTML 就是真实状态
const {
  data,
  pending: loading,
  refresh
} = await useAsyncData(
  'integration-api-credential',
  async (): Promise<MyCredentialResult | null> => {
    // 未登录时不请求，避免服务端触发登录过期弹窗；交给客户端补拉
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
        message.error(error?.message || 'API 凭证加载失败');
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

const statusMeta = computed(() => {
  switch (status.value) {
    case 'approved':
      return { label: '已开通', type: 'success' as const };
    case 'pending_review':
      return { label: '待审核', type: 'warning' as const };
    case 'rejected':
      return { label: '已拒绝', type: 'error' as const };
    default:
      return { label: '未开通', type: 'default' as const };
  }
});

const apiOrigin = computed(() => {
  // 浏览器端 API 地址来自运行时配置，通常为 origin + "/api"；
  // 开放 API 位于 origin + "/api/v1/upstream/*"，这里只展示 origin。
  const raw = String(runtimeConfig.public.apiBaseLocalUrl || '').trim();
  try {
    return new URL(raw || '/', requestURL.origin).origin;
  } catch {
    return requestURL.origin;
  }
});

const createdAt = computed(() =>
  credential.value?.createTime
    ? String(credential.value.createTime).replace('T', ' ').slice(0, 19)
    : '-'
);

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
    message.success(
      result.credential?.status === 'pending_review'
        ? '申请已提交，请等待平台审核'
        : '申请已提交'
    );
  } catch (error: any) {
    message.error(error?.message || '申请失败');
  } finally {
    submitting.value = false;
  }
};

const regenerate = () => {
  dialog.warning({
    title: '重置 API 凭证',
    content:
      '重置后旧的 API Key 和 Secret 会立即失效，新凭证需要重新审核。确定继续？',
    positiveText: '确定重置',
    negativeText: '取消',
    onPositiveClick: async () => {
      submitting.value = true;
      try {
        const result = await regenerateApiCredential();
        data.value = {
          opened: true,
          canApply: false,
          credential: result.credential
        };
        showSecret(result.apiSecret);
        message.success('凭证已重置，等待重新审核');
      } catch (error: any) {
        message.error(error?.message || '重置失败');
      } finally {
        submitting.value = false;
      }
    }
  });
};

const toggleEnabled = async (value: boolean) => {
  try {
    const result = await updateMyApiCredentialStatus(value);
    if (credential.value) {
      credential.value.isActive = value ? 1 : 0;
    }
    message.success(result || '操作成功');
  } catch (error: any) {
    message.error(error?.message || '操作失败');
    refresh();
  }
};

const showSecret = (secret: string) => {
  revealedSecret.value = secret;
  secretVisible.value = true;
};

const copy = async (value?: string) => {
  if (!value) {
    return;
  }
  if (!navigator.clipboard) {
    message.warning('当前浏览器不支持复制，请手动选择文本复制');
    return;
  }
  try {
    await navigator.clipboard.writeText(value);
    message.success('已复制');
  } catch {
    message.error('复制失败');
  }
};

// 服务端未取到数据（未登录、接口异常）时，回到客户端再补一次
onMounted(() => {
  if (!data.value) {
    refresh();
  }
});
</script>

<template>
  <div class="api-desktop-page">
    <n-spin :show="loading">
      <div class="api-desktop-page__body">
        <section class="api-hero">
          <svg class="api-hero__watermark" viewBox="0 0 120 120" fill="none" aria-hidden="true">
            <path d="M42 28 18 60l24 32M78 28l24 32-24 32M68 20 52 100" stroke="currentColor"
                  stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
          <div class="api-hero__top">
            <span class="api-hero__eyebrow">OPEN API</span>
            <span class="api-hero__status">{{ credential ? statusMeta.label : '未开通' }}</span>
          </div>
          <h1 class="api-hero__title">API 对接</h1>
          <p class="api-hero__desc">
            将本站作为上游接入你的商城系统，使用签名接口同步商品、创建订单并接收交付回调。
          </p>
        </section>

        <div v-if="revealedSecret && secretVisible" class="api-secret-card">
          <button type="button" class="api-secret-card__close" aria-label="关闭" @click="secretVisible = false">
            <van-icon name="cross"/>
          </button>
          <div class="api-secret-card__title">
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor"
                 stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M12 3 4 7v5c0 4.5 3.2 8.5 8 9.8 4.8-1.3 8-5.3 8-9.8V7l-8-4Z"/>
              <path d="M12 8v5M12 16h.01"/>
            </svg>
            <span>请立即保存 API Secret，关闭后无法再次查看</span>
          </div>
          <div class="api-secret-card__row">
            <code class="api-secret-card__value">{{ revealedSecret }}</code>
            <button type="button" class="api-btn api-btn--primary" @click="copy(revealedSecret)">
              复制 Secret
            </button>
          </div>
        </div>

        <section class="api-card">
          <div class="api-card__head">
            <div>
              <h2 class="api-card__title">我的凭证</h2>
              <p class="api-card__desc">查看当前 API 凭证状态与接口开关</p>
            </div>
            <button
                v-if="credential && !isRejected"
                type="button"
                class="api-btn api-btn--ghost"
                :disabled="submitting"
                @click="regenerate"
            >
              重置 API 密钥
            </button>
          </div>

          <div v-if="loadFailed && !loading" class="api-alert api-alert--error">
            <div class="api-alert__title">API 凭证加载失败</div>
            <div class="api-alert__desc">请检查网络连接后重试，当前不会展示申请入口。</div>
            <n-button size="small" secondary type="error" :loading="loading" @click="reload">
              重新加载
            </n-button>
          </div>

          <template v-else-if="!credential">
            <div class="api-onboarding">
              <div class="api-onboarding__icon">
                <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor"
                     stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M8 9 4 12l4 3M16 9l4 3-4 3M14 5l-4 14"/>
                </svg>
              </div>
              <h3 class="api-onboarding__title">还没有 API 凭证</h3>
              <p class="api-onboarding__desc">
                开通后即可使用签名接口拉取商品、创建订单，并通过回调接收发货结果。申请需要平台管理员审核。
              </p>
              <div class="api-steps">
                <div class="api-step">
                  <span>1</span>
                  <div><strong>提交申请</strong><small>填写申请并等待平台审核</small></div>
                </div>
                <div class="api-step">
                  <span>2</span>
                  <div><strong>获取凭证</strong><small>审核通过后获得 API Key 与 Secret</small></div>
                </div>
                <div class="api-step">
                  <span>3</span>
                  <div><strong>接入系统</strong><small>按接口说明签名调用开放接口</small></div>
                </div>
              </div>
              <button
                  type="button"
                  class="api-btn api-btn--primary api-btn--lg"
                  :disabled="submitting"
                  @click="apply"
              >
                {{ submitting ? '提交中...' : '申请 API 凭证' }}
              </button>
            </div>
          </template>

          <template v-else>
            <div v-if="isRejected" class="api-alert api-alert--error">
              <div class="api-alert__title">申请被拒绝</div>
              <div class="api-alert__desc">{{ credential.rejectReason || '未填写拒绝原因' }}</div>
              <button
                  type="button"
                  class="api-btn api-btn--danger"
                  :disabled="submitting"
                  @click="apply"
              >
                重新申请
              </button>
            </div>
            <div v-else-if="isPending" class="api-alert api-alert--warning">
              凭证正在等待平台审核，审核通过后接口自动生效。
            </div>
            <div v-else-if="isApproved && !isEnabled" class="api-alert api-alert--warning">
              接口已停用，下游请求会被拒绝。可在下方重新启用。
            </div>

            <div class="api-credential-grid">
              <div class="api-credential-item is-wide">
                <span class="api-credential-item__label">API Key</span>
                <div class="api-credential-item__value-row">
                  <code class="api-mono">{{ credential.apiKey || '-' }}</code>
                  <button type="button" class="api-copy-btn" @click="copy(credential.apiKey)">
                    复制
                  </button>
                </div>
              </div>

              <div class="api-credential-item">
                <span class="api-credential-item__label">凭证状态</span>
                <div class="api-credential-item__value">
                  <span class="api-status-pill" :class="'is-' + statusMeta.type">
                    {{ statusMeta.label }}
                  </span>
                </div>
              </div>

              <div class="api-credential-item">
                <span class="api-credential-item__label">接口开关</span>
                <div class="api-credential-item__value">
                  <n-switch
                      v-if="isApproved"
                      :value="isEnabled"
                      :loading="submitting"
                      @update:value="toggleEnabled"
                  />
                  <span v-else class="ac-muted">审核通过后可启用</span>
                </div>
              </div>

              <div class="api-credential-item">
                <span class="api-credential-item__label">申请时间</span>
                <div class="api-credential-item__value">{{ createdAt }}</div>
              </div>

              <div class="api-credential-item is-wide">
                <span class="api-credential-item__label">API 地址</span>
                <div class="api-credential-item__value-row">
                  <code class="api-mono">{{ apiOrigin || '当前站点' }}</code>
                </div>
              </div>
            </div>

            <div class="api-card__note">
              申请 API 凭证后，可将本站作为上游接入你的商城系统，自动使用会员余额下单并接收交付回调。
            </div>
          </template>
        </section>

        <section class="api-card">
          <div class="api-card__head">
            <div>
              <h2 class="api-card__title">接口说明</h2>
              <p class="api-card__desc">签名方式、接口列表与字段说明</p>
            </div>
          </div>
          <div class="ac-doc">
            <common-view-md :content="apiDocMarkdown" />
          </div>
        </section>
      </div>
    </n-spin>
  </div>
</template>

<style scoped lang="less">
.api-desktop-page__body {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.api-hero {
  position: relative;
  overflow: hidden;
  box-sizing: border-box;
  padding: 18px 20px;
  border-radius: 18px;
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
    top: -72px;
    right: -46px;
    width: 170px;
    height: 170px;
    background: rgba(255, 255, 255, 0.1);
  }

  &::after {
    left: -46px;
    bottom: -76px;
    width: 148px;
    height: 148px;
    background: rgba(255, 255, 255, 0.06);
  }
}

.api-hero__watermark {
  position: absolute;
  right: 6px;
  bottom: -18px;
  width: 112px;
  height: 112px;
  color: #fff;
  opacity: 0.12;
  pointer-events: none;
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
  padding: 4px 10px;
  border: 1px solid rgba(255, 255, 255, 0.18);
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.14);
  color: rgba(255, 255, 255, 0.94);
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.9px;
}

.api-hero__status {
  padding: 4px 10px;
  border-radius: 999px;
  background: rgba(0, 0, 0, 0.16);
  color: rgba(255, 255, 255, 0.94);
  font-size: 12px;
}

.api-hero__title {
  position: relative;
  z-index: 1;
  margin: 13px 0 0;
  color: #fff;
  font-size: 22px;
  font-weight: 700;
  line-height: 1.3;
}

.api-hero__desc {
  position: relative;
  z-index: 1;
  margin: 6px 0 0;
  max-width: 560px;
  color: rgba(255, 255, 255, 0.84);
  font-size: 13px;
  line-height: 1.65;
}

.api-secret-card {
  position: relative;
  padding: 13px 15px;
  border: 1px solid color-mix(in srgb, #f0a020 36%, transparent);
  border-radius: 16px;
  background: color-mix(in srgb, #f0a020 8%, var(--bomaos-background-color));
}

.api-secret-card__close {
  position: absolute;
  top: 10px;
  right: 10px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  border: 0;
  border-radius: 50%;
  background: transparent;
  color: var(--bomaos-text-color-2);
  cursor: pointer;

  &:hover {
    background: var(--bomaos-hover-color);
  }
}

.api-secret-card__title {
  display: flex;
  align-items: center;
  gap: 6px;
  padding-right: 24px;
  color: #b87600;
  font-size: 13px;
  font-weight: 600;
}

.api-secret-card__row {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
  margin-top: 10px;
}

.api-secret-card__value {
  flex: 1;
  min-width: 220px;
  padding: 9px 11px;
  border-radius: 10px;
  background: var(--bomaos-background-color);
  color: var(--bomaos-text-color);
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 12px;
  line-height: 1.5;
  word-break: break-all;
}

.api-card {
  box-sizing: border-box;
  padding: 16px 18px;
  border: var(--bomaos-border-color);
  border-radius: 16px;
  background: var(--bomaos-background-color);
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.03);
}

.api-card__head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 14px;
}

.api-card__title {
  margin: 0;
  color: var(--bomaos-color-dark);
  font-size: 16px;
  font-weight: 700;
}

.api-card__desc {
  margin: 4px 0 0;
  color: var(--bomaos-text-color-2);
  font-size: 12px;
}

.api-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  height: 34px;
  padding: 0 14px;
  border: 1px solid transparent;
  border-radius: 999px;
  font-family: inherit;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  transition: opacity 0.18s ease, background-color 0.18s ease;

  &:disabled {
    cursor: not-allowed;
    opacity: 0.6;
  }
}

.api-btn--primary {
  background: var(--bomaos-color-primary);
  color: #fff;
  box-shadow: 0 4px 12px color-mix(in srgb, var(--bomaos-color-primary) 26%, transparent);
}

.api-btn--ghost {
  border-color: var(--bomaos-border-color);
  background: var(--bomaos-gray-1);
  color: var(--bomaos-text-color);
}

.api-btn--danger {
  border-color: rgba(208, 48, 80, 0.28);
  background: rgba(208, 48, 80, 0.08);
  color: #d03050;
}

.api-btn--lg {
  height: 40px;
  padding: 0 22px;
  font-size: 14px;
}

.api-alert {
  margin-bottom: 14px;
  padding: 11px 13px;
  border-radius: 12px;
  font-size: 12px;
  line-height: 1.6;
}

.api-alert--error {
  border: 1px solid rgba(208, 48, 80, 0.26);
  background: color-mix(in srgb, #d03050 6%, var(--bomaos-background-color));
  color: #d03050;

  .api-btn {
    margin-top: 9px;
  }
}

.api-alert--warning {
  border: 1px solid color-mix(in srgb, #f0a020 32%, transparent);
  background: color-mix(in srgb, #f0a020 8%, var(--bomaos-background-color));
  color: #b87600;
}

.api-alert__title {
  font-weight: 600;
  margin-bottom: 4px;
}

.api-alert__desc {
  color: var(--bomaos-text-color-2);
}

.api-onboarding {
  padding: 16px 4px 4px;
  text-align: center;
}

.api-onboarding__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 54px;
  height: 54px;
  border-radius: 16px;
  background: var(--bomaos-color-2);
  color: var(--bomaos-color-primary);
}

.api-onboarding__title {
  margin: 12px 0 0;
  color: var(--bomaos-color-dark);
  font-size: 17px;
  font-weight: 700;
}

.api-onboarding__desc {
  max-width: 520px;
  margin: 7px auto 0;
  color: var(--bomaos-text-color-2);
  font-size: 13px;
  line-height: 1.75;
}

.api-steps {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
  margin: 18px 0;
}

.api-step {
  display: flex;
  align-items: flex-start;
  gap: 9px;
  padding: 12px;
  border-radius: 12px;
  background: var(--bomaos-gray-1);
  text-align: left;

  > span {
    display: inline-flex;
    flex: none;
    align-items: center;
    justify-content: center;
    width: 22px;
    height: 22px;
    border-radius: 50%;
    background: var(--bomaos-color-2);
    color: var(--bomaos-color-primary);
    font-size: 11px;
    font-weight: 700;
  }

  strong {
    display: block;
    color: var(--bomaos-text-color);
    font-size: 12px;
    font-weight: 600;
  }

  small {
    display: block;
    margin-top: 2px;
    color: var(--bomaos-text-color-2);
    font-size: 10px;
    line-height: 1.5;
  }
}

.api-credential-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}

.api-credential-item {
  display: flex;
  flex-direction: column;
  gap: 5px;
  padding: 11px 12px;
  border-radius: 12px;
  background: var(--bomaos-gray-1);
  min-width: 0;

  &.is-wide {
    grid-column: 1 / -1;
  }
}

.api-credential-item__label {
  color: var(--bomaos-text-color-3);
  font-size: 11px;
}

.api-credential-item__value {
  display: flex;
  align-items: center;
  min-height: 24px;
  color: var(--bomaos-text-color);
  font-size: 13px;
  font-weight: 500;
}

.api-credential-item__value-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  min-width: 0;
}

.api-mono {
  min-width: 0;
  color: var(--bomaos-text-color);
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 12px;
  font-weight: 500;
  word-break: break-all;
}

.api-copy-btn {
  flex: none;
  height: 26px;
  padding: 0 10px;
  border: 0;
  border-radius: 999px;
  background: var(--bomaos-color-2);
  color: var(--bomaos-color-primary);
  font-family: inherit;
  font-size: 11px;
  font-weight: 600;
  cursor: pointer;

  &:active {
    opacity: 0.8;
  }
}

.api-status-pill {
  padding: 2px 8px;
  border-radius: 999px;
  background: var(--bomaos-gray-2);
  color: var(--bomaos-text-color-2);
  font-size: 11px;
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
}

.api-card__note {
  margin-top: 12px;
  padding: 10px 12px;
  border-radius: 10px;
  background: var(--bomaos-color-2);
  color: var(--bomaos-text-color-2);
  font-size: 12px;
  line-height: 1.6;
}

.ac-muted {
  color: var(--bomaos-text-color-3);
  font-size: 12px;
}

.ac-doc :deep(.markdown-body) {
  font-size: 13px;
  line-height: 1.8;
  color: var(--bomaos-text-color-2);
  background: transparent;
}

.ac-doc :deep(.markdown-body > :first-child) {
  margin-top: 0;
}

.ac-doc :deep(.markdown-body > :last-child) {
  margin-bottom: 0;
}

.ac-doc :deep(.markdown-body h1),
.ac-doc :deep(.markdown-body h2),
.ac-doc :deep(.markdown-body h3) {
  color: var(--bomaos-color-dark);
}

.ac-doc :deep(.markdown-body h3) {
  margin: 18px 0 6px;
  font-size: 14px;
}

.ac-doc :deep(.markdown-body ul) {
  margin: 0;
}

.ac-doc :deep(.markdown-body li + li) {
  margin-top: 4px;
}

.ac-doc :deep(.markdown-body code) {
  padding: 2px 5px;
  border-radius: 4px;
  background: var(--bomaos-color-2);
  color: var(--bomaos-color-primary-text);
}

.ac-doc :deep(.markdown-body pre) {
  padding: 12px;
  border-radius: 10px;
  background: #1f1f1f;
  color: #d9d9d9;
  overflow: auto;
}

@media (max-width: 1000px) {
  .api-steps {
    grid-template-columns: 1fr;
  }

  .api-credential-grid {
    grid-template-columns: 1fr;
  }
}
</style>