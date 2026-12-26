import { getTelegramAuthConfig, telegramLogin } from '~/api/telegram';
import { useMemberStore } from '~/store/useMemberStore';
import { safeFromQuery } from '~/utils/member-auth';
import { loadTelegramWebAppScript } from '~/utils/telegram';

/**
 * 在 Telegram 小程序环境打开站点时，使用 WebApp initData 静默完成会员登录。
 * 普通浏览器环境不会执行任何操作。
 */
export default defineNuxtPlugin((nuxtApp) => {
  if (!import.meta.client) return;

  const run = () => {
    void nuxtApp.runWithContext(async () => {
      try {
        const config = await getTelegramAuthConfig();
        if (!config.enabled || !config.miniAppEnabled) return;
        const webApp = await loadTelegramWebAppScript();
        webApp?.ready?.();
        const initData = String(webApp?.initData || '');
        if (!initData) return;
        const token = useCookie('token');
        if (token.value) {
          return;
        }
        await telegramLogin({ type: 'miniapp', initData });
        await useMemberStore().fetchMemberInfo();
        webApp?.expand?.();
        const route = useRoute();
        if (route.path === '/login' || route.path === '/register') {
          const router = useRouter();
          await router.replace(safeFromQuery(route) || '/');
        }
      } catch (e) {
        // 自动登录失败时保留正常登录页，由登录组件提供重试入口。
        console.warn('[telegram-miniapp] auto login skipped:', e);
      }
    });
  };

  if (document.readyState === 'complete') {
    run();
  } else {
    window.addEventListener('load', run, { once: true });
  }
});
