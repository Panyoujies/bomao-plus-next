<script setup lang="ts">
import type {OrdersDto} from "~/api/income/orders/model";
import {pageOrders} from "~/api/income/orders";
import {useSettingStore} from "~/store/useSettingStore";
import type {StoreSetting} from "~/api/settings/store-setting/model";

const setting = useSettingStore().setting as StoreSetting;

const showCheck = ref<boolean>(false);
// 当前编辑数据
const current = ref<OrdersDto | null>(null);

/**
 * 打开订单交付详情
 * @param value
 */
const openCheck = (value: OrdersDto) => {
  showCheck.value = true;
  current.value = value;
}

/* 路由和路由器实例 */
const route = useRoute();

type OrderFilter = { status?: number };

const parseFilter = (query: Record<string, any>): OrderFilter => {
  const rawStatus = Array.isArray(query.status) ? query.status[0] : query.status;
  const status = Number.parseInt(String(rawStatus ?? ''), 10);
  if (Number.isFinite(status) && status >= 0) {
    return { status };
  }
  return {};
};

const orderFilter = ref<OrderFilter>(parseFilter(route.query));
const pageSize = 6;
const currentPage = ref<number>(1);
const total = ref<number>(0);

const isLoading = ref<boolean>(false);
const refreshing = ref<boolean>(false);
const loadingMore = ref<boolean>(false);

const ordersList = ref<OrdersDto[]>([]);

const finished = computed(() => ordersList.value.length >= total.value);

const getOrders = async (page: number) => {
  const data = await pageOrders({ limit: pageSize, page, ...orderFilter.value });
  return {
    list: (data.list ?? []) as OrdersDto[],
    count: data.count ?? 0,
  };
};

const loadFirstPage = async (showSkeleton = true) => {
  if (showSkeleton) {
    isLoading.value = true;
  }
  loadingMore.value = false;
  try {
    const res = await getOrders(1);
    ordersList.value = res.list;
    total.value = res.count;
    currentPage.value = 1;
  } catch (e) {
    console.error(e);
    showNotify({ type: 'warning', message: '订单加载失败，请稍后重试' });
  } finally {
    if (showSkeleton) {
      isLoading.value = false;
    }
  }
};

/* 首次加载时获取订单数据，并返回值 */
const { data } = await useAsyncData("read_orders_mobile", async () => {
  isLoading.value = true;
  try {
    return await getOrders(1);
  } catch (e) {
    console.error(e);
    return { list: [] as OrdersDto[], count: 0 };
  } finally {
    isLoading.value = false;
  }
});

/* 更新订单列表和 total */
if (data.value) {
  ordersList.value = data.value.list;
  total.value = data.value.count;
}

/* 取消/支付后刷新列表 */
const reloadOrders = async () => {
  await loadFirstPage(false);
};

/* 下拉刷新 */
const onRefresh = async () => {
  loadingMore.value = false;
  try {
    const res = await getOrders(1);
    ordersList.value = res.list;
    total.value = res.count;
    currentPage.value = 1;
  } catch (e) {
    console.error(e);
    showNotify({ type: 'warning', message: '刷新失败，请稍后重试' });
  } finally {
    refreshing.value = false;
  }
};

/* 上拉加载更多 */
const onLoad = async () => {
  if (finished.value || isLoading.value || refreshing.value) {
    loadingMore.value = false;
    return;
  }
  loadingMore.value = true;
  try {
    const nextPage = currentPage.value + 1;
    const res = await getOrders(nextPage);
    const existingIds = new Set(ordersList.value.map((item) => item.orderId));
    const appended = res.list.filter((item) => !existingIds.has(item.orderId));
    ordersList.value = [...ordersList.value, ...appended];
    total.value = res.count;
    currentPage.value = nextPage;
  } catch (e) {
    console.error(e);
    showNotify({ type: 'warning', message: '加载更多失败，请稍后重试' });
  } finally {
    loadingMore.value = false;
  }
};

const scrollContentToTop = () => {
  if (!import.meta.client) {
    return;
  }
  const scroller = document.querySelector<HTMLElement>(
      '.mobile-content-layout .n-layout-scroll-container'
  );
  scroller?.scrollTo({ top: 0, behavior: 'smooth' });
};

/* 监听筛选参数变化，重新加载第一页 */
watch(
    () => route.query.status,
    async (newValue, oldValue) => {
      if (newValue === oldValue) {
        return;
      }
      orderFilter.value = parseFilter(route.query);
      scrollContentToTop();
      await loadFirstPage();
    }
);

const filterTabs = [
  { label: '全部', value: 'all' },
  { label: '待付款', value: 'unpaid' },
  { label: '已付款', value: 'paid' },
  { label: '待发货', value: 'manual' },
  { label: '已完成', value: 'delivered' }
] as const;

const activeFilter = computed(() => {
  const status = orderFilter.value.status;
  if (status === 0) {
    return 'unpaid';
  }
  if (status === 1) {
    return 'paid';
  }
  if (status === 2) {
    return 'manual';
  }
  if (status === 3) {
    return 'delivered';
  }
  return 'all';
});

const orderFilterTabsRef = ref<HTMLElement | null>(null);
const orderFilterIndicatorRef = ref<HTMLElement | null>(null);
const { ready: orderFilterIndicatorReady } = useJellyIndicator(
    orderFilterTabsRef,
    orderFilterIndicatorRef,
    () => Math.max(0, filterTabs.findIndex((tab) => tab.value === activeFilter.value)),
    {
      buttonSelector: '.order-filter-btn',
      getRect: (button, container) => {
        const containerRect = container.getBoundingClientRect();
        const buttonRect = button.getBoundingClientRect();
        const width = 20;
        return {
          left: buttonRect.left - containerRect.left + buttonRect.width / 2 - width / 2,
          top: buttonRect.bottom - containerRect.top - 8,
          width,
          height: 3
        };
      }
    }
);

const setFilter = (value: typeof filterTabs[number]['value']) => {
  if (value === 'all') {
    navigateTo({path: '/user/orders'});
    return;
  }
  const query: Record<string, string> = {};
  if (value === 'unpaid') {
    query.status = '0';
  } else if (value === 'paid') {
    query.status = '1';
  } else if (value === 'manual') {
    query.status = '2';
  } else if (value === 'delivered') {
    query.status = '3';
  }
  navigateTo({path: '/user/orders', query});
};

const emptyTitle = computed(() =>
  activeFilter.value === 'all' ? '您还未购买任何商品' : '暂无相关订单'
);
const emptyDesc = computed(() =>
  activeFilter.value === 'all' ? '去首页看看喜欢的商品吧' : '换个分类看看其他订单'
);

const handleEmptyAction = () => {
  if (activeFilter.value === 'all') {
    navigateTo('/');
    return;
  }
  setFilter('all');
};
</script>

<template>
  <div class="orders-page">
    <div
        ref="orderFilterTabsRef"
        class="order-filter-bar"
        :class="{ 'is-jelly-ready': orderFilterIndicatorReady }"
    >
      <span ref="orderFilterIndicatorRef" class="order-filter-indicator" aria-hidden="true"/>
      <button
          v-for="tab in filterTabs"
          :key="tab.value"
          type="button"
          class="order-filter-btn"
          :class="{ active: activeFilter === tab.value }"
          @click="setFilter(tab.value)"
      >
        {{ tab.label }}
      </button>
    </div>

    <van-pull-refresh v-model="refreshing" class="orders-refresh" @refresh="onRefresh">
      <div :key="activeFilter" class="orders-content bomaos-tab-panel">
        <div v-if="setting.orderAnnouncement" class="order-announcement">
          <common-view-md :content="setting.orderAnnouncement as string" />
        </div>

        <template v-if="!isLoading">
          <van-list
              v-model:loading="loadingMore"
              :finished="finished"
              :finished-text="ordersList.length > 0 ? '已经到底啦' : ''"
              :immediate-check="false"
              @load="onLoad"
          >
            <div v-if="ordersList.length > 0" class="orders-list">
              <mobile-user-orders-order-item
                  v-for="item in ordersList"
                  :key="item.orderId"
                  :data="item"
                  @done="openCheck"
                  @changed="reloadOrders"
              />
            </div>

            <div v-else class="orders-empty">
              <div class="orders-empty__icon" aria-hidden="true">
                <svg width="44" height="44" viewBox="0 0 64 41" xmlns="http://www.w3.org/2000/svg">
                  <g transform="translate(0 1)" fill="none" fill-rule="evenodd">
                    <ellipse fill="var(--bomaos-gray-3)" cx="32" cy="33" rx="32" ry="7"/>
                    <g fill-rule="nonzero" stroke="var(--bomaos-gray-5)">
                      <path d="M55 12.76L44.854 1.258C44.367.474 43.656 0 42.907 0H21.093c-.749 0-1.46.474-1.947 1.257L9 12.761V22h46v-9.24z"/>
                      <path d="M41.613 15.931c0-1.605.994-2.93 2.227-2.931H55v18.137C55 33.26 53.68 35 52.05 35h-40.1C10.32 35 9 33.259 9 31.137V13h11.16c1.233 0 2.227 1.323 2.227 2.928v.022c0 1.605 1.005 2.901 2.237 2.901h14.752c1.232 0 2.237-1.308 2.237-2.913v-.007z" fill="var(--bomaos-gray-2)"/>
                    </g>
                  </g>
                </svg>
              </div>
              <p class="orders-empty__title">{{ emptyTitle }}</p>
              <p class="orders-empty__desc">{{ emptyDesc }}</p>
              <button type="button" class="orders-empty__btn" @click="handleEmptyAction">
                {{ activeFilter === 'all' ? '去逛逛' : '查看全部订单' }}
                <van-icon name="arrow" size="12"/>
              </button>
            </div>
          </van-list>
        </template>

        <div v-else class="orders-skeleton-list">
          <mobile-user-orders-order-skeleton v-for="index in 3" :key="index"/>
        </div>
      </div>
    </van-pull-refresh>

    <!-- 订单交付详情 -->
    <mobile-user-orders-check v-model:visible="showCheck" :data="current" @changed="reloadOrders"/>
  </div>
</template>

<style scoped lang="less">
.orders-page {
  min-height: 100%;
  background: var(--bomaos-back);
}

.order-filter-bar {
  position: sticky;
  top: 0;
  z-index: 20;
  isolation: isolate;
  display: flex;
  align-items: center;
  padding: 0 6px;
  border-bottom: 1px solid color-mix(in srgb, var(--bomaos-text-color) 9%, transparent);
  background: linear-gradient(
    180deg,
    color-mix(in srgb, var(--bomaos-background-color) 84%, transparent) 0%,
    color-mix(in srgb, var(--bomaos-background-color) 66%, transparent) 100%
  );
  -webkit-backdrop-filter: blur(18px) saturate(160%);
  backdrop-filter: blur(18px) saturate(160%);
}

.order-filter-indicator {
  position: absolute;
  top: 0;
  left: 0;
  z-index: 0;
  border-radius: 999px;
  background: var(--bomaos-color-primary);
  opacity: 0;
  pointer-events: none;
  will-change: transform;
}

.order-filter-bar.is-jelly-ready .order-filter-indicator {
  opacity: 1;
}

.order-filter-btn {
  position: relative;
  z-index: 1;
  display: inline-flex;
  flex: 1;
  align-items: center;
  justify-content: center;
  height: 44px;
  padding: 0 4px;
  border: 0;
  background: transparent;
  color: var(--bomaos-text-color-2);
  font-family: inherit;
  font-size: 13px;
  font-weight: 500;
  line-height: 1;
  white-space: nowrap;
  cursor: pointer;
  transition: color 0.2s ease;
  -webkit-tap-highlight-color: transparent;

  &::after {
    content: "";
    position: absolute;
    bottom: 5px;
    left: 50%;
    width: 20px;
    height: 3px;
    border-radius: 999px;
    background: var(--bomaos-color-primary);
    opacity: 0;
    transform: translateX(-50%) scaleX(0.4);
    transition: opacity 0.2s ease, transform 0.24s cubic-bezier(0.22, 0.61, 0.36, 1);
  }

  &.active {
    color: var(--bomaos-color-primary);
    font-weight: 600;

    &::after {
      opacity: 1;
      transform: translateX(-50%) scaleX(1);
    }
  }
}

.order-filter-bar.is-jelly-ready .order-filter-btn.active::after {
  opacity: 0;
}

.orders-content {
  padding: 12px 12px 20px;
}

.order-announcement {
  margin-bottom: 12px;
  padding: 12px 14px;
  border: var(--bomaos-border-color);
  border-radius: 14px;
  background: var(--bomaos-background-color);
  color: var(--bomaos-text-color-2);
  font-size: 12px;
  line-height: 1.7;

  :deep(.markdown-body) {
    color: inherit;
    font-size: inherit;
    line-height: inherit;
  }

  :deep(.markdown-body > :first-child) {
    margin-top: 0;
  }

  :deep(.markdown-body > :last-child) {
    margin-bottom: 0;
  }
}

.orders-list,
.orders-skeleton-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.orders-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 48px 20px;
  border: var(--bomaos-border-color);
  border-radius: 14px;
  background: var(--bomaos-background-color);
}

.orders-empty__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 76px;
  height: 76px;
  border-radius: 50%;
  background: var(--bomaos-color-2);
}

.orders-empty__title {
  margin-top: 14px;
  color: var(--bomaos-text-color);
  font-size: 15px;
  font-weight: 600;
}

.orders-empty__desc {
  margin-top: 6px;
  color: var(--bomaos-text-color-3);
  font-size: 12px;
}

.orders-empty__btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  height: 36px;
  margin-top: 18px;
  padding: 0 20px;
  border: 0;
  border-radius: 999px;
  background: var(--bomaos-color-primary);
  color: #fff;
  font-family: inherit;
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  box-shadow: 0 3px 8px color-mix(in srgb, var(--bomaos-color-primary) 24%, transparent);
  -webkit-tap-highlight-color: transparent;
}

.orders-refresh {
  min-height: calc(100vh - 170px);
}

.orders-refresh :deep(.van-list__finished-text),
.orders-refresh :deep(.van-list__loading) {
  color: var(--bomaos-text-color-3);
  font-size: 12px;
}
</style>
