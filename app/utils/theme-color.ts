/** 前台默认主题色（蓝色） */
export const DEFAULT_THEME_COLOR = '#409EFF';

export interface ThemeColorOption {
  label: string;
  value: string;
}

/** 个人中心可选主题色 */
export const THEME_COLOR_OPTIONS: ThemeColorOption[] = [
  { label: '经典蓝', value: '#409EFF' },
  { label: '翡翠绿', value: '#1BA45F' },
  { label: '活力紫', value: '#7B4FE0' },
  { label: '暖阳橙', value: '#E07F1C' },
  { label: '珊瑚红', value: '#E34D59' },
  { label: '青碧', value: '#13A8C9' },
  { label: '琥珀黄', value: '#F5A623' }
];

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

/** 只接受 #RRGGBB，避免把非法值写入 CSS 变量 */
export function normalizeThemeColor(value?: string | null): string {
  if (!value) {
    return '';
  }
  const color = String(value).trim();
  return HEX_COLOR_RE.test(color) ? color.toUpperCase() : '';
}

/** 按比例把颜色混合到白色或黑色，用于生成 hover / pressed 色 */
export function mixHexColor(
  color: string,
  target: '#ffffff' | '#000000',
  weight: number
): string {
  const normalized = normalizeThemeColor(color) || DEFAULT_THEME_COLOR;
  const ratio = Math.min(1, Math.max(0, weight));
  const targetChannels = target === '#ffffff' ? [255, 255, 255] : [0, 0, 0];
  const channels = [0, 2, 4].map((offset, index) => {
    const channel = parseInt(normalized.slice(1 + offset, 3 + offset), 16);
    return Math.round(channel + (targetChannels[index] - channel) * ratio);
  });
  return `#${channels
    .map((channel) => channel.toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase()}`;
}
