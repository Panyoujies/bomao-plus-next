<script setup lang="ts">
import type {ClassifyDto} from "~/api/product/classify/model";
import {listClassifyDtos} from "~/api/product/classify";
import type {StoreSetting} from "~/api/settings/store-setting/model";
import {getShippingTypeName, getShippingTypeTagType} from "~/utils/common-util";
import {useSettingStore} from "~/store/useSettingStore";
import type {FormInst} from "naive-ui";

const setting = useSettingStore().setting as StoreSetting;

// 文本公告模式沿用公共导航，公告位于页面顶部原本的位置
const isTextNoticeMode = computed(() => Number(setting.homeCarouselMode) === 1);

// 首页标题优先使用单独的短标题，留空时回退到网站描述
const homeSeoTitle = computed(() => {
  const siteName = String(setting.websiteName ?? '').trim();
  const suffix =
      String(setting.homeTitle ?? '').trim() ||
      String(setting.description ?? '').trim();
  if (!suffix) {
    return siteName;
  }
  return siteName ? `${siteName} - ${suffix}` : suffix;
});

// 分类与商品数据
const searchQuery = ref<string[]>([]);

// 客户端切换回首页时使用 lazy 获取，先渲染页面骨架，避免被接口阻塞
const classifyQuery = useAsyncData("read_products", () => listClassifyDtos(), {
  lazy: import.meta.client
});
const classifyList = computed<ClassifyDto[]>(
    () => (classifyQuery.data.value ?? []) as ClassifyDto[]
);

const filteredClassifyList = computed<ClassifyDto[]>(() => {
  const list = classifyList.value;
  if (searchQuery.value.length === 0) {
    return list;
  }
  return list.map((item) => {
    const products = (item.products ?? []).filter((product) => {
      return searchQuery.value.some((query) =>
          (product.name && product.name.toLowerCase().includes(query)) ||
          (product.description && product.description.toLowerCase().includes(query))
      );
    });
    return {
      ...item,
      products
    };
  }).filter((item) => (item.products?.length ?? 0) > 0);
});

// 首次加载且没有任何缓存数据时展示骨架屏
const isLoading = computed(
    () => classifyQuery.status.value === "pending" && classifyList.value.length === 0
);

//
const formRef = ref<FormInst | null>(null)

/**
 * 发起搜索
 */
const onSearch = (name?: string) => {
  const query = name?.trim().toLowerCase() || '';
  searchQuery.value = query.split(/\s+/).filter(Boolean);
};

const visible = ref<boolean>(false);
const dialogSeen = useCookie("isDialogMessage");
let dialogTimer: ReturnType<typeof setTimeout> | null = null;

onMounted(() => {
  if (setting.isDialogMessage == 1 && !dialogSeen.value) {
    dialogTimer = setTimeout(() => {
      visible.value = true;
      dialogTimer = null;
    }, 500)
  }
})

onBeforeUnmount(() => {
  if (dialogTimer) {
    clearTimeout(dialogTimer);
    dialogTimer = null;
  }
})

useHead({
  meta: [
    { name: 'Keywords', content: setting.keywords },
  ],
})

useSeoMeta({
  title: homeSeoTitle,
  description: setting.description,
  ogTitle: homeSeoTitle,
  ogDescription: setting.description,
  ogImage: setting.websiteIcon || '/assets/favicon.svg',
  twitterCard: 'summary',
  twitterTitle: homeSeoTitle,
  twitterDescription: setting.description,
  twitterImage: setting.websiteIcon || '/assets/favicon.svg'
})
</script>

<template>
  <div>
    <div v-if="isTextNoticeMode" class="home-notice">
      <div class="home-notice-card">
        <common-view-md
            v-if="setting.placard"
            :content="setting.placard as string"
        />
        <p v-else class="home-notice-empty">首页公告暂未配置</p>
      </div>
    </div>
    <div class="home-wrap">
      <n-spin :show="isLoading">
        <div v-if="isLoading" class="m-home-skeleton">
          <n-card
              v-for="i in 2"
              :key="i"
              :bordered="false"
              style="margin-bottom: 15px"
              :content-style="{padding: '15px'}"
          >
            <n-skeleton text :repeat="4" />
          </n-card>
        </div>
        <div v-else-if="filteredClassifyList.length >= 1">
          <template v-for="item in filteredClassifyList" :key="item.classifyId">
            <n-card
                :id="item.classifyId"
                :title="item.name"
                :bordered="false"
                :segmented="{
                      content: true,
                      footer: 'soft'
                    }"
                :header-style="{padding: '13px 15px'}"
                :content-style="{padding: 0}"
            >
              <template #header-extra>
                <n-tag :bordered="true" size="small" type="success">
                  {{ item.productCount }} 个商品
                </n-tag>
              </template>
              <nuxt-link
                  class="van-cell clickable"
                  :style="{padding: '15px'}"
                  v-for="product in item.products"
                  :key="product.productId"
                  :to="'/product/' + product.uniqueLink"
              >
                <div style="margin-right: 15px; display: inherit;">
                  <van-image
                      :width="50"
                      :height="50"
                      round
                      fit="cover"
                      style="border-radius: 5px; background-color: rgba(0, 0, 0, 0.05); display: block;"
                      :src="product.coverImage as string"
                      :lazy-load="true"
                  >
                    <template v-slot:loading>
                      <van-loading type="spinner" size="40" />
                    </template>
                  </van-image>
                </div>
                <div class="van-cell__title">
                  <div class="title">
                  <span class="name" :style="{ fontSize: '18px'}">
                    <n-ellipsis :line-clamp="2" :tooltip="false">
                      <n-highlight :text="product.name" :patterns="searchQuery"/>
                    </n-ellipsis>
                  </span>
                    <div style="margin-top: 2px; color: var(--bomaos-gray-6);; line-height: 1.5;">
                      <n-ellipsis :line-clamp="2" :tooltip="false">
                        <n-highlight :text="product.description" :patterns="searchQuery"/>
                      </n-ellipsis>
                    </div>
                  </div>
                  <div class="van-cell__label" style="margin-top: 5px">
                    <n-space :size="0" style="align-items: center;">
                      <div class="action">
                        <n-tag
                            size="small"
                            :bordered="false"
                            :type="getShippingTypeTagType(product.shippingType)"
                        >
                          {{ getShippingTypeName(product.shippingType) }}
                        </n-tag>
                      </div>
                      <n-divider vertical />
                      <div class="action">
                        <span style="margin-right: 5px;">价格:</span>
                        <span style="color: var(--bomaos-color-danger); font-weight: bold">
                        {{ (product.skuCount ?? product.categoryCount ?? 0) <= 1
                            ? Number(product.price ?? 0).toFixed(2)
                            : (product.skuCount ?? product.categoryCount ?? 0) >= 2
                                ? (product.minPrice != null && product.maxPrice != null && Number(product.minPrice).toFixed(2) === Number(product.maxPrice).toFixed(2)
                                    ? Number(product.minPrice).toFixed(2)
                                    : product.minPrice != null && product.maxPrice != null
                                        ? Number(product.minPrice).toFixed(2) + ' ~ ' + Number(product.maxPrice).toFixed(2)
                                        : Number(product.price ?? 0).toFixed(2))
                                : Number(product.price ?? product.minPrice ?? 0).toFixed(2)
                          }}
                      </span>
                      </div>
                      <n-divider vertical />
                      <div class="action">
                        <span>库存: </span>
                        <span style="margin-left: 5px; color: var(--bomaos-color-primary)">{{ product.unusedCount }}</span>
                      </div>
                    </n-space>
                  </div>
                </div>
              </nuxt-link>
            </n-card>
          </template>
        </div>
        <desktop-common-empty v-else description="暂无商品" height="350px" :is-button="false">
          <template #icon>
            <svg width="64" height="41" viewBox="0 0 64 41" xmlns="http://www.w3.org/2000/svg"><g transform="translate(0 1)" fill="none" fill-rule="evenodd"><ellipse fill="#f5f5f5" cx="32" cy="33" rx="32" ry="7"></ellipse><g fill-rule="nonzero" stroke="#d9d9d9"><path d="M55 12.76L44.854 1.258C44.367.474 43.656 0 42.907 0H21.093c-.749 0-1.46.474-1.947 1.257L9 12.761V22h46v-9.24z"></path><path d="M41.613 15.931c0-1.605.994-2.93 2.227-2.931H55v18.137C55 33.26 53.68 35 52.05 35h-40.1C10.32 35 9 33.259 9 31.137V13h11.16c1.233 0 2.227 1.323 2.227 2.928v.022c0 1.605 1.005 2.901 2.237 2.901h14.752c1.232 0 2.237-1.308 2.237-2.913v-.007z" fill="#fafafa"></path></g></g></svg>
          </template>
        </desktop-common-empty>
      </n-spin>
      <mobile-common-placard-dialog v-if="setting.isDialogMessage == 1" v-model:visible="visible" :content="setting.dialogMessage"/>
    </div>
      <mobile-home-coupon-popup />
  </div>

</template>

<style scoped lang="less">
.home-wrap {
  margin: 15px 15px;
}

.home-notice {
  padding: 15px 15px 0;
  margin-bottom: 15px;
}

.home-notice-card {
  padding: 15px;
  overflow: hidden;
  border-radius: 12px;
  background: var(--bomaos-background-color);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.12);
}

.home-notice-empty {
  margin: 0;
  font-size: 14px;
  color: var(--bomaos-text-color-2);
  text-align: center;
}

:deep(.n-card) {
  margin-bottom: 15px;
}

.van-cell {
  position: relative;
  display: flex;
  box-sizing: border-box;
  width: 100%;
  padding: 20px;
  overflow: hidden;
  color: #000000;
  font-size: 14px;
  line-height: 24px;
  border-bottom: 1px solid #f0f0f0;

  &:nth-last-child(1) {
    border-bottom: 0px solid transparent;
  }

  &:hover {
    background-color: #f5f5f561;
  }
}

html.van-theme-dark .van-cell {
  color: var(--bomaos-gray-8);
  border-bottom-color: #45494a;

  &:hover {
    background-color: rgba(255, 255, 255, 0.06);
  }
}

.van-cell--clickable {
  cursor: pointer;
}

.van-cell__title, .van-cell__value {
  flex: 1;
  display: flex;
  flex-direction: column;
  justify-content: space-between;

  .title {
    display: flex;
    flex-direction: column;
    .name {
      span{
        font-weight: 600;
        font-size: 16px;
      }
    }
  }
}

.van-cell__label {
  margin-top: 0px;
  color: var(--bomaos-text-color-2);
  font-size: 12px;
  line-height: 18px;

  .action {
    font-size: 13px;
    display: flex;
    align-items: center;
  }
}

.van-cell__value {
  position: relative;
  overflow: hidden;
  color: var(--bomaos-text-color-2);
  text-align: right;
  vertical-align: middle;
  word-wrap: break-word;
}

.van-icon {
  position: relative;
  display: inline-block;
  font: 14px/1 vant-icon;
  font-size: inherit;
  text-rendering: auto;
  -webkit-font-smoothing: antialiased;
}

.van-cell__left-icon, .van-cell__right-icon {
  height: 24px;
  font-size: 16px;
  line-height: 24px;
}

.van-cell__right-icon {
  margin-left: 4px;
  color: #969799;
}

.n-spin-container {
  position: relative;
  min-height: 100px;
}

:deep(.n-card__action) {
  padding: 15px !important;
  .footer-bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }
}
</style>