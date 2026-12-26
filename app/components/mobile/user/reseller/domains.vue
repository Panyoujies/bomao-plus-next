<script setup lang="ts">
import { computed, ref } from 'vue';
import { showNotify } from 'vant';
import { submitResellerDomain } from '~/api/reseller';
import type { ResellerProfileSnapshot } from '~/api/reseller/model';
import {
  formatResellerTime,
  resellerDomainStatusMap,
  resellerVerifyStatusMap
} from '~/utils/reseller';

const props = defineProps<{
  snapshot: ResellerProfileSnapshot | null;
}>();

const emit = defineEmits<{
  (e: 'refresh'): void;
}>();

const domain = ref('');
const submitting = ref(false);

const active = computed(() => props.snapshot?.profile?.status === 'active');
const domains = computed(() => props.snapshot?.domains || []);

const requestUrl = useRequestURL();
const domainUrl = (host?: string) =>
  host ? `${requestUrl.protocol}//${host}` : '';

const HOST_REGEX =
  /^(?=.{1,253}$)(?!-)[a-z0-9-]{1,63}(?<!-)(\.(?!-)[a-z0-9-]{1,63}(?<!-))+$/;

const statusTone = (status?: string) => {
  if (status === 'active') return 'success';
  if (status === 'pending_review') return 'warning';
  return 'muted';
};

const submit = async () => {
  if (!active.value || submitting.value) return;
  const host = domain.value.trim().toLowerCase();
  if (!host) {
    showNotify({ type: 'warning', message: '请输入要绑定的域名' });
    return;
  }
  if (!HOST_REGEX.test(host) || host.startsWith('www.')) {
    showNotify({
      type: 'warning',
      message: '请输入正确的域名，例如 shop.example.com（不要包含 http://、端口或路径）'
    });
    return;
  }
  submitting.value = true;
  try {
    await submitResellerDomain(host);
    showNotify({ type: 'success', message: '域名已提交，请等待平台审核' });
    domain.value = '';
    emit('refresh');
  } catch (error: any) {
    showNotify({ type: 'warning', message: error?.message || '域名提交失败' });
  } finally {
    submitting.value = false;
  }
};

const copy = async (host?: string) => {
  if (!host) return;
  try {
    await navigator.clipboard.writeText(domainUrl(host));
    showNotify({ type: 'success', message: '链接已复制' });
  } catch {
    showNotify({ type: 'warning', message: '复制失败，请手动复制' });
  }
};
</script>

<template>
  <div class="reseller-domains">
    <section v-if="!active" class="reseller-warning-card">
      分销商身份启用后才能绑定和管理域名。
    </section>

    <section class="reseller-card">
      <div class="reseller-card__title">
        <span class="reseller-card__bar"/>
        <span>绑定自定义域名</span>
      </div>
      <p class="reseller-card__desc">
        提交后由平台人工审核，审核通过并解析生效后即可通过该域名访问你的分销站。
      </p>

      <div class="domain-input-row">
        <van-field
            v-model="domain"
            class="bomaos-vant-field"
            :border="false"
            clearable
            :disabled="!active || submitting"
            placeholder="例如 shop.example.com"
            @keyup.enter="submit"
        />
        <button
            type="button"
            class="domain-submit-btn"
            :disabled="!active || submitting"
            @click="submit"
        >
          {{ submitting ? '提交中...' : '提交审核' }}
        </button>
      </div>

      <div class="domain-tip">
        <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"
             stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <circle cx="12" cy="12" r="9"/>
          <path d="M12 11v5M12 8h.01"/>
        </svg>
        <span>提示：请提前将域名解析到平台服务器；平台分配的二级域名由管理员在审核通过后自动生效。</span>
      </div>
    </section>

    <section class="reseller-card">
      <div class="reseller-card__head">
        <div class="reseller-card__title">我的域名</div>
        <span class="reseller-count-badge">{{ domains.length }} 个</span>
      </div>

      <div v-if="!domains.length" class="domain-empty">
        <div class="domain-empty__icon">
          <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8"
               stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <circle cx="12" cy="12" r="9"/>
            <path d="M3 12h18M12 3a15 15 0 0 1 0 18a15 15 0 0 1 0-18Z"/>
          </svg>
        </div>
        <span>还没有绑定域名</span>
      </div>

      <div v-else class="domain-list">
        <div v-for="item in domains" :key="item.id" class="domain-card">
          <div class="domain-card__top">
            <div class="domain-card__name">{{ item.domain }}</div>
            <span class="domain-status-pill" :class="'is-' + statusTone(item.status)">
              {{ resellerDomainStatusMap[item.status || '']?.label || item.status }}
            </span>
          </div>

          <div class="domain-card__tags">
            <span v-if="item.isPrimary === 1" class="domain-tag is-primary">主域名</span>
            <span class="domain-tag">{{ item.type === 'subdomain' ? '系统子域' : '自定义域' }}</span>
            <span class="domain-tag">
              验证：{{ resellerVerifyStatusMap[item.verificationStatus || ''] || item.verificationStatus || '-' }}
            </span>
          </div>

          <div class="domain-card__bottom">
            <span class="domain-card__time">
              提交于 {{ formatResellerTime(item.createTime) }}
            </span>
            <div v-if="item.status === 'active'" class="domain-card__actions">
              <button type="button" class="domain-action-btn" @click="copy(item.domain)">
                复制链接
              </button>
              <a
                  :href="domainUrl(item.domain)"
                  target="_blank"
                  rel="noopener"
                  class="domain-action-btn is-primary"
              >
                访问
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped lang="less">
.reseller-domains {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.reseller-warning-card {
  padding: 11px 13px;
  border: 1px solid color-mix(in srgb, #f0a020 32%, transparent);
  border-radius: 12px;
  background: color-mix(in srgb, #f0a020 8%, var(--bomaos-background-color));
  color: #b87600;
  font-size: 12px;
  line-height: 1.6;
}

.reseller-card {
  box-sizing: border-box;
  padding: 14px;
  border: var(--bomaos-border-color);
  border-radius: 16px;
  background: var(--bomaos-background-color);
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.03);
}

.reseller-card__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 12px;
}

.reseller-card__title {
  display: flex;
  align-items: center;
  gap: 6px;
  color: var(--bomaos-color-dark);
  font-size: 14px;
  font-weight: 600;
  line-height: 1.4;
}

.reseller-card__bar {
  width: 3px;
  height: 14px;
  border-radius: 999px;
  background: var(--bomaos-color-primary);
}

.reseller-card__desc {
  margin: 7px 0 11px;
  color: var(--bomaos-text-color-2);
  font-size: 12px;
  line-height: 1.6;
}

.reseller-count-badge {
  padding: 2px 8px;
  border-radius: 999px;
  background: var(--bomaos-gray-1);
  color: var(--bomaos-text-color-2);
  font-size: 11px;
}

.domain-input-row {
  display: flex;
  align-items: stretch;
  gap: 8px;
}

.domain-input-row :deep(.bomaos-vant-field) {
  flex: 1;
  min-width: 0;
}

.domain-submit-btn {
  flex: none;
  padding: 0 14px;
  border: 0;
  border-radius: 12px;
  background: var(--bomaos-color-primary);
  color: #fff;
  font-family: inherit;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;

  &:disabled {
    cursor: not-allowed;
    opacity: 0.55;
  }

  &:active:not(:disabled) {
    opacity: 0.86;
  }
}

.domain-tip {
  display: flex;
  align-items: flex-start;
  gap: 5px;
  margin-top: 10px;
  color: var(--bomaos-text-color-3);
  font-size: 11px;
  line-height: 1.6;

  svg {
    flex: none;
    margin-top: 2px;
    color: var(--bomaos-color-primary);
  }
}

.domain-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 22px 0 16px;
  color: var(--bomaos-text-color-3);
  font-size: 12px;
}

.domain-empty__icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 46px;
  height: 46px;
  border-radius: 14px;
  background: var(--bomaos-gray-1);
  color: var(--bomaos-gray-6);
}

.domain-list {
  display: flex;
  flex-direction: column;
  gap: 9px;
}

.domain-card {
  padding: 11px;
  border-radius: 12px;
  background: var(--bomaos-gray-1);
}

.domain-card__top {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
}

.domain-card__name {
  min-width: 0;
  color: var(--bomaos-color-dark);
  font-size: 14px;
  font-weight: 600;
  line-height: 1.45;
  overflow-wrap: anywhere;
}

.domain-status-pill {
  flex: none;
  padding: 2px 7px;
  border-radius: 999px;
  background: var(--bomaos-gray-2);
  color: var(--bomaos-text-color-2);
  font-size: 10px;
  line-height: 1.4;

  &.is-success {
    background: rgba(24, 160, 88, 0.12);
    color: #18a058;
  }

  &.is-warning {
    background: rgba(240, 160, 32, 0.14);
    color: #d48806;
  }
}

.domain-card__tags {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
  margin-top: 7px;
}

.domain-tag {
  padding: 2px 6px;
  border-radius: 5px;
  background: var(--bomaos-background-color);
  color: var(--bomaos-text-color-2);
  font-size: 10px;
  line-height: 1.5;

  &.is-primary {
    background: var(--bomaos-color-2);
    color: var(--bomaos-color-primary);
  }
}

.domain-card__bottom {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-top: 8px;
  flex-wrap: wrap;
}

.domain-card__time {
  color: var(--bomaos-text-color-3);
  font-size: 10px;
  line-height: 1.4;
}

.domain-card__actions {
  display: flex;
  align-items: center;
  gap: 6px;
}

.domain-action-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  height: 27px;
  padding: 0 10px;
  border: var(--bomaos-border-color);
  border-radius: 999px;
  background: var(--bomaos-background-color);
  color: var(--bomaos-text-color-2);
  font-family: inherit;
  font-size: 11px;
  text-decoration: none;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;

  &.is-primary {
    border-color: transparent;
    background: var(--bomaos-color-primary);
    color: #fff;
  }
}
</style>
