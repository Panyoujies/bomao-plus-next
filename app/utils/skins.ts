/** 默认皮肤：普通效果 */
export const DEFAULT_SKIN = 'default';

export interface SkinOption {
  value: string;
  label: string;
  description: string;
  preview: string;
}

/** 个人中心可选皮肤 */
export const SKIN_OPTIONS: SkinOption[] = [
  {
    value: 'default',
    label: '默认',
    description: '清爽留白',
    preview: '/assets/skins/default.svg'
  },
  {
    value: 'candy',
    label: '糖果乐园',
    description: '粉色云朵',
    preview: '/assets/skins/candy.svg'
  },
  {
    value: 'forest',
    label: '森林小镇',
    description: '草木清新',
    preview: '/assets/skins/forest.svg'
  },
  {
    value: 'ocean',
    label: '海盐汽水',
    description: '蓝色海浪',
    preview: '/assets/skins/ocean.svg'
  },
  {
    value: 'space',
    label: '星空漫游',
    description: '梦幻星球',
    preview: '/assets/skins/space.svg'
  },
  {
    value: 'custom',
    label: '自定义',
    description: '上传背景图',
    preview: ''
  }
];

/** 只允许预设皮肤值，避免把任意字符串写进页面属性 */
export function normalizeSkin(value?: string | null): string {
  const skin = String(value ?? '').trim().toLowerCase();
  return SKIN_OPTIONS.some((option) => option.value === skin)
    ? skin
    : DEFAULT_SKIN;
}

/** 自定义背景只接受 http(s) 或站内绝对路径，避免非法值写入 CSS */
export function normalizeSkinBackground(value?: string | null): string {
  const url = String(value ?? '').trim();
  if (!url) {
    return '';
  }
  if (!/^(https?:\/\/|\/)/i.test(url)) {
    return '';
  }
  if (/["'\\\s]/.test(url)) {
    return '';
  }
  return url;
}
