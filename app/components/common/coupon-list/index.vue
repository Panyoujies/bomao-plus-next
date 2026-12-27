<script setup lang="ts">
import type { MemberCouponItem } from '~/api/coupon';

const props = withDefaults(
  defineProps<{
    coupons?: MemberCouponItem[];
    modelValue?: number | null;
    loading?: boolean;
    showNoUse?: boolean;
    price?: number;
    emptyUsableText?: string;
    emptyUnusableText?: string;
  }>(),
  {
    coupons: () => [],
    modelValue: 0,
    loading: false,
    showNoUse: true,
    price: 0,
    emptyUsableText: '暂无可用优惠券',
    emptyUnusableText: '暂无不可用优惠券'
  }
);

const emit = defineEmits<{
  (e: 'update:modelValue', value: number): void;
}>();

type TabKey = 'usable' | 'unusable';
const activeTab = ref<TabKey>('usable');

const usableCoupons = computed(() =>
  (props.coupons || []).filter((item) => item.usable !== false)
);
const unusableCoupons = computed(() =>
  (props.coupons || []).filter((item) => item.usable === false)
);

const activeList = computed(() =>
  activeTab.value === 'usable' ? usableCoupons.value : unusableCoupons.value
);

const selectedId = computed(() => Number(props.modelValue ?? 0));

const chooseCoupon = (coupon: MemberCouponItem) => {
  if (coupon.usable === false) {
    return;
  }
  emit('update:modelValue', Number(coupon.memberCouponId));
};

const chooseNone = () => {
  emit('update:modelValue', 0);
};
</script>

<template>
  <div class="coupon-list">
    <div class="coupon-list__tabs" role="tablist" aria-label="优惠券筛选">
      <button
        type="button"
        role="tab"
        class="coupon-list__tab"
        :class="{ active: activeTab === 'usable' }"
        :aria-selected="activeTab === 'usable'"
        @click="activeTab = 'usable'"
      >
        <span>可使用</span>
        <em>{{ usableCoupons.length }}</em>
      </button>
      <button
        type="button"
        role="tab"
        class="coupon-list__tab"
        :class="{ active: activeTab === 'unusable' }"
        :aria-selected="activeTab === 'unusable'"
        @click="activeTab = 'unusable'"
      >
        <span>不可用</span>
        <em>{{ unusableCoupons.length }}</em>
      </button>
    </div>

    <div class="coupon-list__body">
      <van-skeleton
        v-if="loading"
        title
        :row="4"
        :loading="loading"
        class="coupon-list__skeleton"
      />

      <template v-else>
        <template v-if="activeTab === 'usable'">
          <div
            v-if="showNoUse"
            class="coupon-list__none"
            :class="{ selected: selectedId === 0 }"
            role="button"
            tabindex="0"
            @click="chooseNone"
            @keydown.enter="chooseNone"
          >
            <div class="coupon-list__none-main">
              <span class="coupon-list__none-title">不使用优惠券</span>
              <span class="coupon-list__none-desc">
                当前订单金额 {{ Number(price).toFixed(2) }} 元
              </span>
            </div>
            <span class="coupon-list__radio" :class="{ checked: selectedId === 0 }">
              <svg
                v-if="selectedId === 0"
                viewBox="0 0 24 24"
                width="14"
                height="14"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="m5 12.5 4.2 4.2L19 7"
                  stroke="currentColor"
                  stroke-width="3"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                />
              </svg>
            </span>
          </div>

          <div v-if="usableCoupons.length" class="coupon-list__items">
            <common-coupon-item
              v-for="coupon in usableCoupons"
              :key="coupon.memberCouponId"
              :coupon="coupon"
              mode="select"
              :selected="selectedId === Number(coupon.memberCouponId)"
              @select="chooseCoupon"
            />
          </div>
          <div v-else class="coupon-list__empty">{{ emptyUsableText }}</div>
        </template>

        <template v-else>
          <div v-if="unusableCoupons.length" class="coupon-list__items">
            <common-coupon-item
              v-for="coupon in unusableCoupons"
              :key="coupon.memberCouponId"
              :coupon="coupon"
              mode="select"
              disabled
            />
          </div>
          <div v-else class="coupon-list__empty">{{ emptyUnusableText }}</div>
        </template>
      </template>
    </div>
  </div>
</template>

<style scoped lang="less">
.coupon-list {
  display: flex;
  flex-direction: column;
  min-height: 0;
  height: 100%;
}

.coupon-list__tabs {
  position: relative;
  display: flex;
  flex: none;
  gap: 18px;
  padding: 0 16px;
  border-bottom: var(--bomaos-border-color);
  background: var(--bomaos-background-color);
}

.coupon-list__tab {
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 44px;
  padding: 0 2px;
  border: 0;
  background: transparent;
  color: var(--bomaos-text-color-2);
  font-family: inherit;
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;

  em {
    font-style: normal;
    font-size: 12px;
    opacity: 0.8;
  }

  &.active {
    color: var(--bomaos-text-color);
    font-weight: 600;

    &::after {
      position: absolute;
      right: 0;
      bottom: 0;
      left: 0;
      height: 2.5px;
      border-radius: 2px;
      background: var(--bomaos-color-primary);
      content: '';
    }
  }
}

.coupon-list__body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 12px 14px 16px;
  -webkit-overflow-scrolling: touch;
}

.coupon-list__skeleton {
  padding: 8px 4px;
}

.coupon-list__items {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.coupon-list__empty {
  padding: 48px 12px;
  color: var(--bomaos-text-color-3);
  font-size: 13px;
  text-align: center;
}

.coupon-list__none {
  display: flex;
  align-items: center;
  justify-content: space-between;
  box-sizing: border-box;
  margin-bottom: 10px;
  padding: 13px 14px;
  border: var(--bomaos-border-color);
  border-radius: 14px;
  background: var(--bomaos-back);
  cursor: pointer;

  &.selected {
    border-color: var(--bomaos-color-primary);

    .coupon-list__radio {
      border-color: var(--bomaos-color-primary);
      background: var(--bomaos-color-primary);
      color: #fff;
    }
  }
}

.coupon-list__none-main {
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
}

.coupon-list__none-title {
  color: var(--bomaos-text-color);
  font-size: 14px;
  font-weight: 600;
}

.coupon-list__none-desc {
  color: var(--bomaos-text-color-3);
  font-size: 11px;
}

.coupon-list__radio {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
  width: 20px;
  height: 20px;
  border: 1.5px solid var(--bomaos-text-color-3);
  border-radius: 50%;
  color: transparent;
}
</style>
