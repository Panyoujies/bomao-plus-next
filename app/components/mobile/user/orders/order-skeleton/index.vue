<template>
  <div class="order-skeleton">
    <div class="order-skeleton__header">
      <n-skeleton text style="width: 120px; height: 12px;"/>
      <n-skeleton text round style="width: 52px; height: 22px;"/>
    </div>
    <div class="order-skeleton__product">
      <n-skeleton style="width: 64px; height: 64px; border-radius: 12px;" :sharp="false"/>
      <div class="order-skeleton__info">
        <n-skeleton text style="width: 78%; height: 18px;"/>
        <n-skeleton text style="width: 52%; margin-top: 8px;"/>
        <n-skeleton text style="width: 42%; margin-top: 8px;"/>
      </div>
    </div>
    <div class="order-skeleton__summary">
      <div>
        <n-skeleton text style="width: 44px; height: 11px;"/>
        <n-skeleton text style="width: 72px; height: 18px; margin-top: 7px;"/>
      </div>
      <div class="order-skeleton__summary-right">
        <n-skeleton text style="width: 44px; height: 11px;"/>
        <n-skeleton text style="width: 58px; height: 15px; margin-top: 7px;"/>
      </div>
    </div>
    <div class="order-skeleton__footer">
      <n-skeleton style="width: 86px; height: 34px; border-radius: 999px;" :sharp="false"/>
      <n-skeleton style="width: 92px; height: 34px; border-radius: 999px;" :sharp="false"/>
    </div>
  </div>
</template>

<style scoped lang="less">
.order-skeleton {
  padding: 14px;
  border: var(--bomaos-border-color);
  border-radius: 14px;
  background: var(--bomaos-background-color);
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.03);
}

.order-skeleton__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.order-skeleton__product {
  display: flex;
  gap: 11px;
  margin-top: 12px;
}

.order-skeleton__info {
  flex: 1;
  min-width: 0;
}

.order-skeleton__summary {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 12px;
  padding: 11px 12px;
  border-radius: 10px;
  background: var(--bomaos-gray-1);
}

.order-skeleton__summary-right {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
}

.order-skeleton__footer {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 12px;
  padding-top: 11px;
  border-top: 1px dashed var(--bomaos-gray-4);
}
</style>
