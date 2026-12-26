import type { OrdersDto } from '~/api/income/orders/model';

const ORDER_PAYMENT_TIMEOUT_MS = 30 * 60 * 1000;

/**
 * 解析后端返回的 Asia/Shanghai 时间字符串（yyyy-MM-dd HH:mm:ss）。
 */
function parseOrderTime(value?: string | null): number {
  if (!value) {
    return 0;
  }
  const raw = String(value).trim();
  if (!raw) {
    return 0;
  }
  const normalized = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(raw)
    ? raw.replace(' ', 'T') + '+08:00'
    : raw;
  const time = Date.parse(normalized);
  return Number.isNaN(time) ? 0 : time;
}

export function getOrderPaymentDeadline(order?: OrdersDto | null): number {
  if (!order) {
    return 0;
  }
  const locked = parseOrderTime(order.stockLockExpireTime);
  if (locked) {
    return locked;
  }
  const created = parseOrderTime(order.createTime);
  return created ? created + ORDER_PAYMENT_TIMEOUT_MS : 0;
}

export function formatOrderCountdown(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  const pad = (value: number) => String(value).padStart(2, '0');
  if (hours > 0) {
    return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
  }
  return `${pad(minutes)}:${pad(seconds)}`;
}
