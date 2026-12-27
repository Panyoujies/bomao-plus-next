/** 优惠券展示与格式化工具 */

export interface CouponDisplayLike {
  discountType?: number | null;
  discountValue?: number | null;
  minOrderAmount?: number | null;
}

export function formatCouponNumber(value?: number | string | null) {
  const num = Number(value ?? 0);
  if (!Number.isFinite(num)) {
    return '0';
  }
  return Number(num.toFixed(2)).toString();
}

/** 优惠券面额主文案：满减为元数，折扣为几折 */
export function couponValueText(coupon?: CouponDisplayLike | null) {
  if (!coupon) {
    return '';
  }
  const value = formatCouponNumber(coupon.discountValue);
  return Number(coupon.discountType) === 1 ? `${value}折` : `${value}元`;
}

/** 优惠券左侧面额拆分，便于排版 */
export function couponValueParts(coupon?: CouponDisplayLike | null) {
  if (!coupon) {
    return { value: '0', unit: '' };
  }
  return {
    value: formatCouponNumber(coupon.discountValue),
    unit: Number(coupon.discountType) === 1 ? '折' : '元'
  };
}

/** 使用门槛文案 */
export function couponThresholdText(coupon?: CouponDisplayLike | null) {
  const min = Number(coupon?.minOrderAmount ?? 0);
  if (Number.isFinite(min) && min > 0) {
    return `满 ${formatCouponNumber(min)} 元可用`;
  }
  return '无门槛';
}

/** 后端时间 YYYY-MM-DD HH:mm:ss -> 可读日期时间 */
export function formatCouponTime(value?: string | null) {
  if (!value) {
    return '';
  }
  const text = String(value).trim().replace('T', ' ');
  if (/^\d{4}-\d{2}-\d{2}/.test(text)) {
    return text.slice(0, 16);
  }
  const date = new Date(text);
  if (Number.isNaN(date.getTime())) {
    return text;
  }
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** 仅日期 */
export function formatCouponDate(value?: string | null) {
  const text = formatCouponTime(value);
  return text ? text.slice(0, 10) : '';
}

export function memberCouponStatusText(status?: number | null) {
  if (Number(status) === 1) {
    return '已使用';
  }
  if (Number(status) === 2) {
    return '已过期';
  }
  if (Number(status) === 3) {
    return '已锁定';
  }
  return '未使用';
}
