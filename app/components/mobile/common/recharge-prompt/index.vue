<script setup lang="ts">
import { WALLET_RECHARGE_PATH } from '~/utils/balance-payment';

const visible = useState<boolean>('balance-recharge-drawer-visible', () => false);

const close = () => {
  visible.value = false;
};

const goWallet = () => {
  visible.value = false;
  void navigateTo(WALLET_RECHARGE_PATH);
};
</script>

<template>
  <van-popup
    teleport="body"
    v-model:show="visible"
    class="recharge-prompt-drawer"
    position="bottom"
    round
    closeable
    safe-area-inset-bottom
  >
    <div class="recharge-prompt">
      <span class="drawer-handle" aria-hidden="true"></span>
      <h3 class="drawer-title">余额不足</h3>
      <p class="drawer-desc">您的砖石余额不足，是否前往钱包进行充值？</p>
      <div class="drawer-actions">
        <n-button block size="large" @click="close">取消</n-button>
        <n-button block type="primary" size="large" @click="goWallet">
          前往充值
        </n-button>
      </div>
    </div>
  </van-popup>
</template>

<style scoped lang="less">
.recharge-prompt {
  box-sizing: border-box;
  padding: 10px 20px 20px;
  background-color: var(--bomaos-background-color);
}

.drawer-handle {
  display: block;
  width: 36px;
  height: 4px;
  margin: 0 auto 12px;
  border-radius: 999px;
  background-color: var(--bomaos-gray-5);
}

.drawer-title {
  margin: 0;
  padding-right: 32px;
  color: var(--bomaos-text-color);
  font-size: 17px;
  font-weight: 600;
  line-height: 1.4;
}

.drawer-desc {
  margin: 12px 0 20px;
  color: var(--bomaos-text-color-2);
  font-size: 14px;
  line-height: 1.6;
}

.drawer-actions {
  display: flex;
  gap: 10px;

  :deep(.n-button) {
    flex: 1;
  }
}
</style>
