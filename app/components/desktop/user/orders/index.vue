<script setup lang="ts">
import {pageOrders} from "~/api/income/orders";
import type {OrdersDto} from "~/api/income/orders/model";
import {useMessage} from 'naive-ui';
import {useSettingStore} from "~/store/useSettingStore";
import type {StoreSetting} from "~/api/settings/store-setting/model";

const setting = useSettingStore().setting as StoreSetting;

const message = useMessage();

const ordersList = ref<OrdersDto[]>([]);
/* 路由和路由器实例 */
const route = useRoute();

/* 当前页码从 URL 获取，默认 1 */
const currentPage = ref<number>(parseInt(route.query.page as string) || 1);
const total = ref<number>(0);

/* 加载状态 */
const isLoading = ref<boolean>(false);

/* 请求序号：只接受最后一次请求的结果，避免快速翻页时旧数据覆盖新数据 */
let latestRequest = 0;

/* 获取订单数据 */
const getOrders = async (page: number) => {
  const requestId = ++latestRequest;
  isLoading.value = true; // 开始加载
  try {
    const data = await pageOrders({ limit: 6, page });
    if (requestId !== latestRequest) {
      return null;
    }
    return {
      list: data.list as OrdersDto[],
      count: data.count,
    };
  } catch (e) {
    console.error(e);
    return requestId === latestRequest ? { list: [], count: 0 } : null;
  } finally {
    if (requestId === latestRequest) {
      isLoading.value = false; // 加载完成
    }
  }
};

/* 首次加载时获取图册数据，并返回值 */
const { data } = await useAsyncData("read_orders", () => getOrders(currentPage.value));

/* 更新 photoList 和 total */
if (data.value) {
  ordersList.value = data.value.list;
  total.value = data.value.count;
}

/* 监听路由中 page 参数的变化（返回上一页时可能没有 page 参数，重置到第 1 页） */
watch(
    () => route.query.page,
    async (newPage, oldPage) => {
      const isSamePage = newPage === oldPage;
      if (isSamePage) return; // 如果是跳转到同一个页面，不刷新数据

      const page = Math.max(1, parseInt(newPage as string) || 1);
      currentPage.value = page;
      const res = await getOrders(page);
      if (!res) return; // 已过期请求
      ordersList.value = res.list;
      total.value = res.count;
    }
);

/* 当用户点击分页时更新 URL 中的 page 参数 */
const changePage = (page: number) => {
  window.scrollTo({ top: 0, behavior: "smooth" }); // 回到顶部
  navigateTo({ query: { ...route.query, page } });
};

const showCheck = ref<boolean>(false);

// 当前编辑数据
const current = ref<OrdersDto | null>(null);

/**
 * 打开查看卡密
 * @param value
 */
const openCheck = (value: OrdersDto) => {
  showCheck.value = true;
  current.value = value;
}

useHead({
  title: '我的订单 - ' + setting.websiteName,
  meta: [
    { name: 'Keywords', content: setting.keywords },
    { name: 'description', content: setting.description },
  ],
})
</script>

<template>
  <div class="desktop-orders-page">
    <section v-if="setting.orderAnnouncement" class="orders-announcement-card">
      <div class="orders-announcement-card__title">
        <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor"
             stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <circle cx="12" cy="12" r="9"/>
          <path d="M12 11v5M12 8h.01"/>
        </svg>
        <span>订单公告</span>
      </div>
      <div class="orders-announcement-card__body">
        <common-view-md :content="setting.orderAnnouncement as string"/>
      </div>
    </section>

    <template v-if="!isLoading">
      <div v-if="ordersList.length !== 0" class="orders-grid">
        <desktop-user-orders-order-item
            v-for="item in ordersList"
            :key="item.orderId"
            :data="item"
            @done="openCheck"
        />
      </div>
      <section v-else class="orders-empty-card">
        <div class="orders-empty-card__icon">
          <svg width="64" height="41" viewBox="0 0 64 41" xmlns="http://www.w3.org/2000/svg">
            <g transform="translate(0 1)" fill="none" fill-rule="evenodd">
              <ellipse fill="currentColor" opacity="0.06" cx="32" cy="33" rx="32" ry="7"></ellipse>
              <g fill-rule="nonzero" stroke="currentColor" opacity="0.35">
                <path d="M55 12.76L44.854 1.258C44.367.474 43.656 0 42.907 0H21.093c-.749 0-1.46.474-1.947 1.257L9 12.761V22h46v-9.24z"></path>
                <path d="M41.613 15.931c0-1.605.994-2.93 2.227-2.931H55v18.137C55 33.26 53.68 35 52.05 35h-40.1C10.32 35 9 33.259 9 31.137V13h11.16c1.233 0 2.227 1.323 2.227 2.928v.022c0 1.605 1.005 2.901 2.237 2.901h14.752c1.232 0 2.237-1.308 2.237-2.913v-.007z" fill="none"></path>
              </g>
            </g>
          </svg>
        </div>
        <div class="orders-empty-card__title">您还未购买任何商品</div>
        <p class="orders-empty-card__desc">去首页看看有什么喜欢的商品吧</p>
        <n-button type="primary" round @click="navigateTo('/')">前往购买</n-button>
      </section>
    </template>

    <div v-else class="orders-grid">
      <desktop-user-orders-order-skeleton v-for="index in 6" :key="index"/>
    </div>

    <div v-if="!isLoading && total > 0" class="orders-pagination">
      <span class="orders-pagination__total">共 {{ total }} 笔订单</span>
      <a-pagination
          v-model:current="currentPage"
          :total="total"
          :pageSize="6"
          :showSizeChanger="false"
          :simple="$isMobile()"
          @change="changePage"
      />
    </div>

    <!-- 查看卡密 -->
    <desktop-user-orders-check v-model:visible="showCheck" :data="current"/>
  </div>
</template>


<style scoped lang="less">
.desktop-orders-page {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.orders-announcement-card {
  padding: 13px 15px;
  border: var(--bomaos-border-color);
  border-radius: 16px;
  background: var(--bomaos-background-color);
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.03);
}

.orders-announcement-card__title {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 8px;
  color: var(--bomaos-text-color);
  font-size: 13px;
  font-weight: 600;

  svg {
    color: var(--bomaos-color-primary);
  }
}

.orders-announcement-card__body {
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

.orders-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
}

.orders-empty-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: 420px;
  padding: 30px;
  border: var(--bomaos-border-color);
  border-radius: 16px;
  background: var(--bomaos-background-color);
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.03);
  text-align: center;
  color: var(--bomaos-text-color-3);
}

.orders-empty-card__icon {
  margin-bottom: 12px;
}

.orders-empty-card__title {
  color: var(--bomaos-color-dark);
  font-size: 15px;
  font-weight: 600;
}

.orders-empty-card__desc {
  margin: 5px 0 16px;
  color: var(--bomaos-text-color-2);
  font-size: 12px;
}

.orders-pagination {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 15px;
  border: var(--bomaos-border-color);
  border-radius: 14px;
  background: var(--bomaos-background-color);
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.03);
}

.orders-pagination__total {
  color: var(--bomaos-text-color-2);
  font-size: 12px;
}

@media (max-width: 1100px) {
  .orders-grid {
    grid-template-columns: 1fr;
  }
}
</style>
