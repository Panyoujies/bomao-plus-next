export const MOBILE_SCROLL_COOKIE = 'mobile_last_scroll';
export const MOBILE_INITIAL_SCROLL_VAR = '--mobile-initial-scroll';
export const MOBILE_INITIAL_SCROLL_STATE_KEY = 'mobile-initial-scroll-offset';

export function encodeMobileScrollCookie(fullPath: string, top: number) {
  return `${encodeURIComponent(fullPath)}:${Math.max(0, Math.round(top))}`;
}

/** 读取与当前路由匹配的上次滚动位置，用于 SSR 首屏直接还原 header/内容位置 */
export function parseMobileScrollCookie(
  value: string | null | undefined,
  fullPath: string
): number {
  if (!value || !fullPath) {
    return 0;
  }
  const sep = value.lastIndexOf(':');
  if (sep <= 0) {
    return 0;
  }
  let path = '';
  try {
    path = decodeURIComponent(value.slice(0, sep));
  } catch {
    return 0;
  }
  const top = Number(value.slice(sep + 1));
  if (path !== fullPath || !Number.isFinite(top) || top <= 0) {
    return 0;
  }
  return Math.round(top);
}

/** 清除 SSR 用于模拟初始滚动位置的负边距变量 */
export function clearMobileInitialScrollOffset() {
  if (typeof document === 'undefined') {
    return;
  }
  const shell = document.querySelector<HTMLElement>('.mobile-shell');
  if (shell) {
    shell.style.setProperty(MOBILE_INITIAL_SCROLL_VAR, '0px');
  }
}
