let webAppScriptPromise: Promise<any> | null = null;

/** 按需加载 Telegram WebApp 官方 SDK，供小程序内页面使用 */
export function loadTelegramWebAppScript(): Promise<any> {
  if (process.server) {
    return Promise.resolve(null);
  }
  const existing = (window as any).Telegram?.WebApp;
  if (existing) {
    return Promise.resolve(existing);
  }
  if (webAppScriptPromise) {
    return webAppScriptPromise;
  }
  webAppScriptPromise = new Promise((resolve) => {
    const script = document.createElement('script');
    script.src = 'https://telegram.org/js/telegram-web-app.js';
    script.async = true;
    const finish = () => resolve((window as any).Telegram?.WebApp || null);
    script.onload = finish;
    script.onerror = finish;
    document.head.appendChild(script);
    window.setTimeout(finish, 4000);
  });
  return webAppScriptPromise;
}

/**
 * 判断当前是否运行在 Telegram Mini App（小程序）WebView 中。
 * Telegram 启动小程序时会在 URL hash 附加 tgWebAppData / tgWebAppPlatform 等参数；
 * 部分客户端还会注入 TelegramWebviewProxy 或提前加载 WebApp SDK。
 */
export function isTelegramMiniAppClient(): boolean {
  if (process.server || typeof window === 'undefined') {
    return false;
  }
  const hash = window.location.hash || '';
  if (/(?:^|[#&])tgWebApp(?:Data|Platform|Version|StartParam|ThemeParams)=/i.test(hash)) {
    return true;
  }
  const host = window as any;
  const webApp = host.Telegram?.WebApp;
  if (webApp && (webApp.initData || (webApp.platform && webApp.platform !== 'unknown'))) {
    return true;
  }
  if (host.TelegramWebviewProxy) {
    return true;
  }
  if (/Telegram/i.test(navigator.userAgent || '')) {
    return true;
  }
  return false;
}
