import { defineStore } from 'pinia';
import { DEFAULT_SKIN, normalizeSkin, normalizeSkinBackground } from '~/utils/skins';

const SKIN_COOKIE = 'bomaos-skin';
const SKIN_BG_COOKIE = 'bomaos-skin-bg';

/**
 * 前台皮肤。用 cookie 保存，SSR 首屏就能带上皮肤属性，避免刷新闪回默认皮肤。
 * 会员资料里的 skin 会在 fetchMemberInfo 时同步到这里。
 */
export const useSkinStore = defineStore('skin', () => {
  const cookie = useCookie<string>(SKIN_COOKIE, {
    default: () => DEFAULT_SKIN,
    maxAge: 60 * 60 * 24 * 365,
    sameSite: 'lax'
  });
  const bgCookie = useCookie<string>(SKIN_BG_COOKIE, {
    default: () => '',
    maxAge: 60 * 60 * 24 * 365,
    sameSite: 'lax'
  });

  const skin = ref(normalizeSkin(cookie.value));
  const background = ref(normalizeSkinBackground(bgCookie.value));
  // 自定义皮肤必须带背景图，否则回退到普通皮肤
  const effectiveSkin = computed(() =>
    skin.value === 'custom' && !background.value ? DEFAULT_SKIN : skin.value
  );
  const active = computed(() => effectiveSkin.value !== DEFAULT_SKIN);

  const setSkin = (value?: string | null) => {
    const normalized = normalizeSkin(value);
    skin.value = normalized;
    cookie.value = normalized;
  };

  const setBackground = (value?: string | null) => {
    const normalized = normalizeSkinBackground(value);
    background.value = normalized;
    bgCookie.value = normalized;
  };

  const reset = () => {
    setSkin(DEFAULT_SKIN);
    setBackground('');
  };

  const syncFromMember = (value?: string | null, bg?: string | null) => {
    // 旧版接口不返回对应字段时保留本机选择
    if (value !== undefined) {
      const normalized = normalizeSkin(value);
      skin.value = normalized;
      cookie.value = normalized;
    }
    if (bg !== undefined) {
      const normalizedBg = normalizeSkinBackground(bg);
      background.value = normalizedBg;
      bgCookie.value = normalizedBg;
    }
  };

  return {
    skin,
    background,
    effectiveSkin,
    active,
    setSkin,
    setBackground,
    reset,
    syncFromMember
  };
});
