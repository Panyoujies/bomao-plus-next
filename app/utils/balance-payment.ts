export const WALLET_RECHARGE_PATH = '/user/wallet';

/**
 * 判断接口错误是否为余额/金额不足。
 * 兼容后端返回的“余额不足 / 金额不足”等提示。
 */
export function isInsufficientBalanceError(error: unknown): boolean {
  const message =
    typeof error === 'string'
      ? error
      : String((error as { message?: unknown } | null)?.message ?? '');
  return /(余额|金额).{0,6}(不足|不够)|insufficient/i.test(message);
}
