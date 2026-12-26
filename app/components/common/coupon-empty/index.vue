<script setup lang="ts">
withDefaults(
  defineProps<{
    description?: string;
  }>(),
  {
    description: '暂无优惠券'
  }
);
</script>

<template>
  <div class="coupon-empty">
    <div class="coupon-empty__icon" aria-hidden="true">
      <svg viewBox="0 0 64 64" width="64" height="64" fill="none">
        <rect
          x="8"
          y="16"
          width="48"
          height="32"
          rx="6"
          stroke="currentColor"
          stroke-width="2.5"
          stroke-dasharray="4 3"
        />
        <path
          d="M32 16v32"
          stroke="currentColor"
          stroke-width="2.5"
          stroke-linecap="round"
          stroke-dasharray="3 4"
        />
        <path
          d="M18 27h6M18 33h6M40 27h6M40 33h4"
          stroke="currentColor"
          stroke-width="2.5"
          stroke-linecap="round"
        />
      </svg>
    </div>
    <p class="coupon-empty__text">{{ description }}</p>
    <slot />
  </div>
</template>

<style scoped lang="less">
.coupon-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 48px 16px;
  text-align: center;

  &__icon {
    color: var(--bomaos-text-color-3, #b6bdc9);
    opacity: 0.65;
  }

  &__text {
    margin: 12px 0 0;
    color: var(--bomaos-text-color-3);
    font-size: 13px;
    line-height: 1.5;
  }
}
</style>
