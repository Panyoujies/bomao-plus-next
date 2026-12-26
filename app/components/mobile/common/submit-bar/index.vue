<script setup lang="ts">
import { computed } from 'vue';

const props = withDefaults(defineProps<{
  price: number | string;
  buttonText: string;
  loading?: boolean;
  disabled?: boolean;
}>(), {
  loading: false,
  disabled: false
});

const emit = defineEmits<{
  (e: 'click'): void;
}>();

const priceText = computed(() => {
  const value = Number(props.price ?? 0);
  return Number.isFinite(value) ? value.toFixed(2) : '0.00';
});

const isDisabled = computed(() => props.loading || props.disabled);

const onClick = () => {
  if (isDisabled.value) return;
  emit('click');
};
</script>

<template>
  <Teleport to="body">
    <div class="mobile-submit-bar">
      <div class="mobile-submit-bar__price">
        <span class="unit">¥</span>
        <span class="amount">{{ priceText }}</span>
      </div>
      <button
          type="button"
          class="mobile-submit-bar__btn"
          :disabled="isDisabled"
          @click="onClick"
      >
        <svg v-if="!loading" xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="-3 -4 24 24" aria-hidden="true">
          <path fill="currentColor" d="M7 16a2 2 0 1 1 0-4a2 2 0 0 1 0 4m7 0a2 2 0 1 1 0-4a2 2 0 0 1 0 4M.962 1.923A.962.962 0 0 1 .962 0h1.151c.902 0 1.682.626 1.878 1.506l1.253 5.642c.196.88.976 1.506 1.878 1.506h7.512l1.442-5.77H6.731a.962.962 0 0 1 0-1.922h9.345a1.923 1.923 0 0 1 1.866 2.39L16.5 9.12a1.923 1.923 0 0 1-1.866 1.457H7.122a3.846 3.846 0 0 1-3.755-3.012L2.113 1.923z"/>
        </svg>
        <span v-else class="loading-spinner" aria-hidden="true"/>
        <span>{{ buttonText }}</span>
      </button>
    </div>
  </Teleport>
</template>

<style scoped lang="less">
.mobile-submit-bar {
  position: fixed;
  right: 15px;
  bottom: calc(15px + env(safe-area-inset-bottom, 0px));
  left: 15px;
  z-index: 80;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  box-sizing: border-box;
  height: 64px;
  padding: 0 10px 0 20px;
  border: 1px solid color-mix(in srgb, var(--bomaos-text-color) 10%, transparent);
  border-radius: 999px;
  background: color-mix(in srgb, var(--bomaos-background-color) 70%, transparent);
  -webkit-backdrop-filter: blur(8px) saturate(200%);
  backdrop-filter: blur(8px) saturate(200%);
  box-shadow:
    0 8px 24px rgba(0, 0, 0, 0.12),
    0 2px 8px rgba(0, 0, 0, 0.05);
  animation: mobile-submit-bar-in 0.36s cubic-bezier(0.32, 0.72, 0, 1) 0.16s backwards;
}

@keyframes mobile-submit-bar-in {
  from {
    opacity: 0;
    transform: translate3d(0, calc(100% + 24px), 0);
  }
  to {
    opacity: 1;
    transform: translate3d(0, 0, 0);
  }
}

.mobile-submit-bar.is-retracting {
  pointer-events: none;
  animation: mobile-submit-bar-out 0.28s cubic-bezier(0.32, 0.72, 0, 1) forwards;
  will-change: transform, opacity;
}

@keyframes mobile-submit-bar-out {
  from {
    opacity: 1;
    transform: translate3d(0, 0, 0);
  }
  to {
    opacity: 0;
    transform: translate3d(0, calc(100% + 24px), 0);
  }
}

.mobile-submit-bar__price {
  display: flex;
  flex: 1;
  align-items: baseline;
  min-width: 0;
  color: #d03050;
  font-variant-numeric: tabular-nums;
  line-height: 1;

  .unit {
    margin-right: 2px;
    font-size: 14px;
    font-weight: 600;
  }

  .amount {
    overflow: hidden;
    font-size: 26px;
    font-weight: 700;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}

.mobile-submit-bar__btn {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  gap: 6px;
  height: 44px;
  margin-left: auto;
  padding: 0 22px;
  border: 0;
  border-radius: 999px;
  background: var(--bomaos-color-primary);
  box-shadow: 0 4px 12px color-mix(in srgb, var(--bomaos-color-primary) 28%, transparent);
  color: #fff;
  font-family: inherit;
  font-size: 15px;
  font-weight: 600;
  cursor: pointer;
  transition: opacity 0.18s ease, transform 0.18s ease;
  -webkit-tap-highlight-color: transparent;

  &:active:not(:disabled) {
    opacity: 0.88;
    transform: scale(0.98);
  }

  &:disabled {
    cursor: default;
    opacity: 0.72;
  }

  svg {
    flex-shrink: 0;
  }
}

.loading-spinner {
  width: 16px;
  height: 16px;
  border: 2px solid rgba(255, 255, 255, 0.4);
  border-top-color: #fff;
  border-radius: 50%;
  animation: mobile-submit-spin 0.8s linear infinite;
}

@keyframes mobile-submit-spin {
  to {
    transform: rotate(360deg);
  }
}

@media (prefers-reduced-motion: reduce) {
  .mobile-submit-bar,
  .mobile-submit-bar.is-retracting {
    animation: none;
  }
}
</style>
