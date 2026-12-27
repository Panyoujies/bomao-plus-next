import {defineNuxtPlugin, useRequestHeaders, useState, onNuxtReady} from '#app';
import MobileDetect from 'mobile-detect';
import {isTelegramMiniAppClient} from '~/utils/telegram';

const TELEGRAM_MINIAPP_COOKIE = 'bomaos_tg_miniapp';

function readCookieValue(cookieHeader: string, name: string): string {
  if (!cookieHeader) {
    return '';
  }
  for (const part of cookieHeader.split(';')) {
    const [key, ...rest] = part.trim().split('=');
    if (key === name) {
      return decodeURIComponent(rest.join('='));
    }
  }
  return '';
}

export default defineNuxtPlugin(() => {
  const headers = useRequestHeaders(['user-agent', 'cookie']);
  const md = process.server
    ? new MobileDetect(headers['user-agent'] || '')
    : new MobileDetect(navigator.userAgent);

  const detectedMobile = md.phone() !== null || md.mobile() === 'UnknownMobile';
  const detectedTablet = md.tablet() !== null || md.mobile() === 'UnknownTablet';
  // Telegram Mini Apps should always use the mobile storefront even when the
  // host client reports a desktop user agent (e.g. Telegram Desktop).
  const cookieMiniApp = process.server
    && readCookieValue(headers['cookie'] || '', TELEGRAM_MINIAPP_COOKIE) === '1';

  const mobileState = useState<boolean>(
    'device-is-mobile',
    () => cookieMiniApp || detectedMobile
  );
  const tabletState = useState<boolean>(
    'device-is-tablet',
    () => !cookieMiniApp && detectedTablet
  );
  const desktopState = useState<boolean>(
    'device-is-desktop',
    () => !cookieMiniApp && !detectedMobile && !detectedTablet
  );

  const applyTelegramMiniAppOverride = () => {
    if (!process.client || !isTelegramMiniAppClient()) {
      return;
    }
    mobileState.value = true;
    tabletState.value = false;
    desktopState.value = false;
    try {
      // Keep subsequent SSR loads inside the same Telegram WebView on mobile.
      document.cookie = `${TELEGRAM_MINIAPP_COOKIE}=1; path=/; SameSite=Lax`;
    } catch {
      // ignore cookie failures (private mode / blocked storage)
    }
  };

  if (process.client) {
    // Apply after hydration so the SSR markup matches before the layout swaps.
    onNuxtReady(applyTelegramMiniAppOverride);
  }

  return {
    provide: {
      isMobile: () => {
        void mobileState.value;
        return mobileState.value;
      },
      isTablet: () => {
        void tabletState.value;
        return tabletState.value;
      },
      isDesktop: () => {
        void desktopState.value;
        return desktopState.value;
      }
    }
  };
});
