import request from '~/composables/request';
import type { PageResult } from '~/api';

/** 可领取优惠券模板 */
export interface CouponTemplate {
  couponId: number;
  title?: string;
  description?: string;
  productIds?: string;
  discountType?: number;
  discountValue?: number;
  minOrderAmount?: number;
  totalQuantity?: number;
  remainingQuantity?: number;
  validDays?: number;
  perUserLimit?: number;
  popupEnabled?: number;
  popupDelay?: number;
  popupIntervalHours?: number;
  sendType?: number;
  sendTime?: string | null;
  claimedCount?: number;
  canClaim?: boolean;
}

/** 会员已领取的优惠券 */
export interface MemberCouponItem {
  memberCouponId: number;
  couponId: number;
  status?: number;
  orderId?: string | null;
  claimedAt?: string | null;
  expireTime?: string | null;
  usedAt?: string | null;
  title?: string | null;
  description?: string | null;
  productIds?: string | null;
  discountType?: number | null;
  discountValue?: number | null;
  minOrderAmount?: number | null;
  validDays?: number | null;
  usable?: boolean;
  unusableReason?: string;
  discountAmount?: number;
  finalPrice?: number;
}

export interface MyCouponPageParam {
  page?: number;
  limit?: number;
  /** 0 未使用 1 已使用 2 已过期 */
  status?: number;
}

export interface UsableCouponResult {
  basePrice: number;
  coupons: MemberCouponItem[];
}

/**
 * 可领取的优惠券列表，popup=true 时只返回开启首页弹窗的券；
 * productId 传入时只返回适用于该商品的券（全场通用券对所有商品生效）
 */
export async function getClaimableCoupons(popup = false, productId?: number) {
  const params: Record<string, number> = {};
  if (popup) {
    params.popup = 1;
  }
  if (productId && productId > 0) {
    params.productId = productId;
  }
  const res = await request.get<CouponTemplate[]>(
    '/coupon/claimable',
    Object.keys(params).length ? params : undefined,
    { server: true }
  );
  if (res.code === 0 && res.data) {
    return res.data;
  }
  return Promise.reject(new Error(res.message || '获取优惠券失败'));
}

/** 商品详情购买栏可领取的优惠券 */
export function getProductClaimableCoupons(productId: number) {
  return getClaimableCoupons(false, productId);
}

/** 领取优惠券 */
export async function claimCoupon(couponId: number) {
  const res = await request.post<{ memberCouponId: number }>('/coupon/claim', {
    couponId
  });
  if (res.code === 0) {
    return res.data;
  }
  return Promise.reject(new Error(res.message || '领取失败'));
}

/** 使用优惠码兑换优惠券 */
export async function redeemCoupon(code: string) {
  const res = await request.post<{ memberCouponId: number }>('/coupon/redeem', {
    code
  });
  if (res.code === 0) {
    return res.data;
  }
  return Promise.reject(new Error(res.message || '兑换失败'));
}

/** 我的优惠券分页 */
export async function pageMyCoupons(params: MyCouponPageParam) {
  const res = await request.get<PageResult<MemberCouponItem>>(
    '/coupon/my/page',
    params,
    { server: true }
  );
  if (res.code === 0 && res.data) {
    return res.data;
  }
  return Promise.reject(new Error(res.message || '获取优惠券失败'));
}

/** 当前商品/规格/数量可用的会员优惠券（含不可用原因） */
export async function getUsableCoupons(
  productId: number,
  skuId?: number,
  number = 1
) {
  const res = await request.get<UsableCouponResult>(
    '/coupon/my/usable',
    { productId, skuId: skuId || undefined, number },
    { server: true }
  );
  if (res.code === 0 && res.data) {
    return res.data;
  }
  return Promise.reject(new Error(res.message || '获取优惠券失败'));
}
