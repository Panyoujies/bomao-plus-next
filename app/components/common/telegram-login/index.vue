<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { useMessage } from 'naive-ui';
import { getTelegramAuthConfig, telegramLogin } from '~/api/telegram';
import type { TelegramAuthConfig } from '~/api/telegram/model';
import { useMemberStore } from '~/store/useMemberStore';
import { goHomeRoute } from '~/utils/page-util';
import { safeFromQuery } from '~/utils/member-auth';
import { loadTelegramWebAppScript } from '~/utils/telegram';

const message = useMessage();
const memberStore = useMemberStore();
const route = useRoute();

const config = ref<TelegramAuthConfig | null>(null);
const loading = ref(false);
const widgetContainer = ref<HTMLElement | null>(null);
const miniInitData = ref('');
let callbackName = '';
let widgetScript: HTMLScriptElement | null = null;

const visible = computed(() => {
  if (!config.value) return false;
  return config.value.widgetEnabled || config.value.miniAppEnabled;
});

const showMiniAppButton = computed(
  () => !!config.value?.miniAppEnabled && !!miniInitData.value
);

const performLogin = async (payload: {
  type: 'miniapp' | 'widget';
  initData?: string;
  data?: Record<string, any>;
}) => {
  if (loading.value) return;
  loading.value = true;
  try {
    await telegramLogin(payload);
    await memberStore.fetchMemberInfo();
    message.success('Telegram 登录成功');
    goHomeRoute(safeFromQuery(route));
  } catch (e: any) {
    message.error(e?.message || 'Telegram 登录失败');
  } finally {
    loading.value = false;
  }
};

const onWidgetAuth = (user: Record<string, any>) => {
  performLogin({ type: 'widget', data: user });
};

const mountWidget = () => {
  if (!config.value?.widgetEnabled || !config.value.botUsername || !widgetContainer.value) {
    return;
  }
  callbackName = `__bomaosTgAuth_${Math.random().toString(36).slice(2)}`;
  (window as any)[callbackName] = onWidgetAuth;
  widgetContainer.value.innerHTML = '';
  const script = document.createElement('script');
  script.async = true;
  script.src = 'https://telegram.org/js/telegram-widget.js?22';
  script.setAttribute('data-telegram-login', config.value.botUsername);
  script.setAttribute('data-size', 'large');
  script.setAttribute('data-userpic', 'false');
  script.setAttribute('data-request-access', 'write');
  script.setAttribute('data-onauth', `${callbackName}(user)`);
  widgetContainer.value.appendChild(script);
  widgetScript = script;
};

const cleanupWidget = () => {
  if (widgetScript) {
    widgetScript.remove();
    widgetScript = null;
  }
  if (callbackName) {
    try {
      delete (window as any)[callbackName];
    } catch {
      (window as any)[callbackName] = undefined;
    }
    callbackName = '';
  }
};

const initMiniApp = async () => {
  if (!config.value?.miniAppEnabled) return;
  const webApp = await loadTelegramWebAppScript();
  webApp?.ready?.();
  if (webApp?.initData) {
    miniInitData.value = String(webApp.initData);
  }
};

const loginMiniApp = () => {
  if (!miniInitData.value) {
    message.warning('请在 Telegram 中打开本页面进行授权登录');
    return;
  }
  performLogin({ type: 'miniapp', initData: miniInitData.value });
};

onMounted(async () => {
  try {
    config.value = await getTelegramAuthConfig();
  } catch {
    return;
  }
  if (!visible.value) return;
  if (config.value.widgetEnabled) {
    mountWidget();
  }
  await initMiniApp();
});

onBeforeUnmount(() => {
  cleanupWidget();
});
</script>

<template>
  <div v-if="visible" class="telegram-login">
    <div class="telegram-login__divider">
      <span>或使用 Telegram 登录</span>
    </div>
    <div
      v-if="config?.widgetEnabled"
      ref="widgetContainer"
      class="telegram-login__widget"
    ></div>
    <n-button
      v-if="showMiniAppButton"
      class="telegram-login__btn"
      type="primary"
      size="large"
      secondary
      :loading="loading"
      block
      @click="loginMiniApp"
    >
      Telegram 一键登录
    </n-button>
    <div
      v-if="config?.miniAppEnabled && !showMiniAppButton && !config?.widgetEnabled"
      class="telegram-login__hint"
    >
      当前在 Telegram 小程序中打开后可自动登录
    </div>
    <div v-if="loading" class="telegram-login__loading">
      正在验证 Telegram 授权…
    </div>
  </div>
</template>

<style scoped lang="less">
.telegram-login {
  width: 100%;
  margin-top: 18px;
}
.telegram-login__divider {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 14px;
  color: var(--bomaos-text-color-3, #98a2b3);
  font-size: 12px;

  &::before,
  &::after {
    flex: 1;
    height: 1px;
    content: '';
    background: rgba(148, 163, 184, 0.24);
  }
}
.telegram-login__widget {
  display: flex;
  justify-content: center;
  min-height: 40px;
  margin-bottom: 10px;
  overflow: hidden;

  :deep(iframe) {
    max-width: 100%;
    border-radius: 8px;
  }
}
.telegram-login__btn {
  border-radius: 999px;
}
.telegram-login__hint {
  color: var(--bomaos-text-color-3, #98a2b3);
  font-size: 12px;
  line-height: 1.6;
  text-align: center;
}
.telegram-login__loading {
  margin-top: 8px;
  color: var(--bomaos-text-color-2, #667085);
  font-size: 12px;
  text-align: center;
}
</style>
