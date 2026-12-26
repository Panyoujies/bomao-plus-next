export const WALLET_RECHARGE_PATH = '/user/wallet';

/**
 * 判断接口错误是否为余额/砖石不足。
 * 兼容后端返回的“付款失败，您的砖石不足”等提示。
 */
export function isInsufficientBalanceError(error: unknown): boolean {
  const message =
    typeof error === 'string'
      ? error
      : String((error as { message?: unknown } | null)?.message ?? '');
  return /(砖石|余额|金额).{0,6}(不足|不够)|insufficient/i.test(message);
}
