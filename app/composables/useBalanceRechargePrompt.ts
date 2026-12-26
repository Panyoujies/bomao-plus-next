import { useDialog } from 'naive-ui';
import { WALLET_RECHARGE_PATH } from '~/utils/balance-payment';

const RECHARGE_DRAWER_VISIBLE_KEY = 'balance-recharge-drawer-visible';

/**
 * 余额支付金额不足时，弹出“是否前往钱包充值”的确认提示。
 * PC 端使用 Dialog，移动端使用底部抽屉（由布局中的 mobile-common-recharge-prompt 渲染）。
 */
export function useBalanceRechargePrompt() {
  const { $isMobile } = useNuxtApp();
  const dialog = useDialog();
  const rechargeDrawerVisible = useState<boolean>(
    RECHARGE_DRAWER_VISIBLE_KEY,
    () => false
  );

  const promptRecharge = () => {
    if ($isMobile()) {
      rechargeDrawerVisible.value = true;
      return;
    }

    dialog.warning({
      title: '余额不足',
      content: '您的砖石余额不足，是否前往钱包进行充值？',
      positiveText: '前往充值',
      negativeText: '取消',
      style: { width: '360px' },
      onPositiveClick: () => {
        void navigateTo(WALLET_RECHARGE_PATH);
      }
    });
  };

  return {
    promptRecharge,
    rechargeDrawerVisible
  };
}
