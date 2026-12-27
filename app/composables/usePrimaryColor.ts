import { useResellerSiteStore } from '~/store/useResellerSiteStore';
import { useThemeColorStore } from '~/store/useThemeColorStore';
import { DEFAULT_THEME_COLOR, normalizeThemeColor } from '~/utils/theme-color';

/**
 * 前台主色优先级：用户个人主题色 > 分销白标主题色 > 默认蓝色。
 */
export function usePrimaryColor() {
  const themeColorStore = useThemeColorStore();
  const resellerSiteStore = useResellerSiteStore();

  return computed(() => {
    if (themeColorStore.color) {
      return themeColorStore.color;
    }
    const resellerColor = normalizeThemeColor(resellerSiteStore.themeColor);
    return resellerColor || DEFAULT_THEME_COLOR;
  });
}
