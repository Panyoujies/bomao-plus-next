<template>
  <n-card class="order-skeleton-card" :bordered="false">
    <div class="order-row">
      <div class="order-product">
        <a-skeleton-avatar active :size="76" shape="square"/>
        <div class="order-info">
          <n-skeleton text :repeat="1" style="width: 42%; height: 18px;"/>
          <n-skeleton text :repeat="1" style="width: 28%; height: 13px;"/>
          <n-skeleton text :repeat="1" style="width: 58%; height: 13px;"/>
        </div>
      </div>
      <div class="order-side">
        <div class="order-side-head">
          <n-skeleton text round style="width: 78px; height: 22px;"/>
          <n-skeleton text round style="width: 58px; height: 20px;"/>
        </div>
        <div class="order-payment">
          <n-skeleton text :repeat="1" style="width: 96px; height: 13px;"/>
        </div>
        <div class="order-actions">
          <a-skeleton-button active size="small" style="width: 76px;"/>
          <a-skeleton-button active size="small" style="width: 56px;"/>
        </div>
      </div>
    </div>
  </n-card>
</template>

<style scoped lang="less">
.order-skeleton-card {
  width: 100%;
  overflow: hidden;
  border-radius: 10px;
  box-shadow: none !important;

  :deep(.n-card__content),
  :deep(.n-card-content) {
    padding: 0 !important;
  }

  :deep(.n-card-header),
  :deep(.n-card__header) {
    display: none;
  }
}

.order-row {
  display: flex;
  align-items: center;
  gap: 18px;
  width: 100%;
  min-width: 0;
  padding: 16px 20px;
  box-sizing: border-box;
}

.order-product {
  display: flex;
  flex: 1 1 auto;
  align-items: center;
  gap: 14px;
  min-width: 0;
}

.order-info {
  flex: 1 1 auto;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 9px;
}

.order-side {
  flex: 0 0 240px;
  align-self: stretch;
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 5px;
  padding-left: 20px;
  border-left: var(--bomaos-border-color);
  box-sizing: border-box;
}

.order-side-head {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 10px;
}

.order-payment {
  display: flex;
  justify-content: flex-end;
}

.order-actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 8px;
}

@media (max-width: 1100px) {
  .order-row {
    gap: 14px;
    padding: 14px 16px;
  }

  .order-side {
    flex-basis: 220px;
    padding-left: 16px;
  }
}

@media (max-width: 820px) {
  .order-row {
    flex-wrap: wrap;
    align-items: flex-start;
  }

  .order-side {
    flex: 1 0 100%;
    padding-left: 0;
    padding-top: 12px;
    border-left: 0;
    border-top: var(--bomaos-border-color);
  }

  .order-side-head {
    justify-content: space-between;
  }

  .order-payment,
  .order-actions {
    justify-content: flex-start;
  }
}
</style>
