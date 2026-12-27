import { defineStore } from 'pinia';
import { normalizeThemeColor } from '~/utils/theme-color';

const THEME_COLOR_COOKIE = 'bomaos-theme-color';

/**
 * 当前登录用户在前台选择的主题色。
 * 用 cookie 保存，SSR 首屏就能拿到，避免刷新时先显示默认蓝色再跳变。
 * 后端会员资料中的 themeColor 会在 fetchMemberInfo 时同步到这里。
 */
export const useThemeColorStore = defineStore('themeColor', () => {
  const cookie = useCookie<string>(THEME_COLOR_COOKIE, {
    default: () => '',
    maxAge: 60 * 60 * 24 * 365,
    sameSite: 'lax'
  });

  const color = ref(normalizeThemeColor(cookie.value));

  const setColor = (value?: string | null) => {
    const normalized = normalizeThemeColor(value);
    color.value = normalized;
    cookie.value = normalized;
  };

  const reset = () => setColor('');

  const syncFromMember = (value?: string | null) => {
    // 旧版后端不会返回 themeColor，此时保留本机已经选好的颜色
    if (value === undefined) {
      return;
    }
    setColor(value);
  };

  return { color, setColor, reset, syncFromMember };
});
