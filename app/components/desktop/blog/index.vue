<script setup lang="ts">
import type {CategoryArticleDto} from "~/api/content/article-category/model";
import {listArticles} from "~/api/content/article";
import type {StoreSetting} from "~/api/settings/store-setting/model";
import {useSettingStore} from "~/store/useSettingStore";

const setting = useSettingStore().setting as StoreSetting;

// 加载状态
const isLoading = ref(true);

const CategoryArticleList = ref<CategoryArticleDto[]>([]);
// 激活项
const currentItem = ref<number>();

/**
 * 查询商品
 */
await useAsyncData("read_article_list", async () => listArticles()).then((d) => {
  CategoryArticleList.value = (d.data.value ?? []) as CategoryArticleDto[];
  if (CategoryArticleList.value.length > 0) {
    // 设置初始的激活项
    currentItem.value = CategoryArticleList.value[0].id;
  }
});

const checkCurrentItem = () => {
  let found = false;
  for (let item of CategoryArticleList.value) {
    const element = document.getElementById(item.id as unknown as string);
    if (element && element.getBoundingClientRect().top <= window.innerHeight / 2) {
      currentItem.value = item.id;
      found = true;
    } else if (found) {
      break;
    }
  }
};

/**
 * 执行平滑跳转到指定位置
 *
 * @param id
 */
const {
  listRef: categoryListRef,
  indicatorStyle,
  updateIndicator
} = useSlidingNavIndicator();

watch(
    [currentItem, CategoryArticleList],
    () => {
      updateIndicator().catch(() => {});
    },
    { flush: "post" }
);

const scrollToElement = (id: string) => {
  const element = document.getElementById(id);
  if (element) {
    const elementRect = element.getBoundingClientRect();
    const absoluteElementTop = elementRect.top + window.pageYOffset;
    const middle = absoluteElementTop - (window.innerHeight / 2) + (elementRect.height / 2);
    window.scrollTo({
      top: middle,
      behavior: 'smooth'
    });
  }
};

onMounted(() => {
  window.addEventListener('scroll', checkCurrentItem);
});

onUnmounted(() => {
  window.removeEventListener('scroll', checkCurrentItem);
});

useHead({
  title: '我的帮助 - ' + setting.websiteName,
  meta: [
    { name: 'Keywords', content: setting.keywords },
    { name: 'description', content: setting.description },
  ],
})
</script>

<template>
  <div class="container">
    <div style="margin: 15px 0; min-height: calc(100vh - 432px)">
      <n-card :bordered="false" :content-style="{padding: '20px'}">
        <common-view-md :content="setting.helpDescription as string" />
      </n-card>
      <n-row gutter="15" style="display: block;">
        <n-col :span="7" class="sticky">
          <n-card
              title="分类导航"
              :bordered="false"
              :segmented="{
                  content: true,
                  footer: 'soft'
                }"
              :header-style="{padding: '13px 20px'}"
              :content-style="{padding: 0}"
          >
            <template #header-extra>
              <span style="color: var(--bomaos-text-color-2)">跳转指定位置</span>
            </template>
            <div ref="categoryListRef" class="blog-category-list">
              <span class="nav-active-indicator" :style="indicatorStyle" aria-hidden="true"></span>
              <div
                  v-for="item in CategoryArticleList"
                  :key="item.id"
                  class="nav-item"
                  :class="{ active: currentItem === item.id, disabled: currentItem === item.id }"
                  @click.prevent="currentItem !== item.id && scrollToElement(item.id as unknown as string)"
              >
                <div class="cover">
                  <van-image
                      :width="25"
                      :height="25"
                      round
                      fit="cover"
                      style="border-radius: 8px"
                      :icon-size="12"
                      :src="item.cover as string"
                      :lazy-load="true"
                  >
                    <template v-slot:loading>
                      <van-loading type="spinner" size="12" />
                    </template>
                  </van-image>
                </div>
                <div class="nav-cell__title">
                  <div :style="{ fontSize: '16px', fontWeight: '500', display: 'flex', alignItems: 'center'}">
                    <n-ellipsis :line-clamp="1" :tooltip="false">
                      {{ item.name }}
                    </n-ellipsis>
                  </div>
                  <div>
                    <n-tag :bordered="false" size="small" class="article-count">
                      {{ item.articleCount }} 个文章
                    </n-tag>
                  </div>
                </div>
              </div>
            </div>
          </n-card>
        </n-col>
        <n-col :span="17">

          <n-card
              v-for="categoryArticleDto in CategoryArticleList"
              :key="categoryArticleDto.id"
              :title="categoryArticleDto.name"
              :id="categoryArticleDto.id"
              :bordered="false"
              :segmented="{
                  content: true,
                  footer: 'soft'
                }"
              :header-style="{padding: '13px 20px'}"
              :content-style="{padding: 0}"
          >
            <template #header-extra>
              <n-tag :bordered="false" size="small" class="article-count">
                文章数量: {{ categoryArticleDto.articleCount }}
              </n-tag>
            </template>
            <!-- 套图详情 -->
            <div class="van-wrapper" :style="{ padding: '0' }">
              <desktop-blog-article-item v-for="item in categoryArticleDto.articleDtoList" :key="item.id" :article="item"/>
            </div>
          </n-card>
        </n-col>
      </n-row>
      <common-product-recommendations
          hot
          title="热门推荐"
          class="blog-recommendations"
      />
    </div>
  </div>
</template>

<style scoped lang="less">
.blog-recommendations {
  margin-top: 15px;
}

:deep(.n-card) {
  margin-bottom: 15px;

  &:last-child {
    margin-bottom: 0px;
  }
}

/* 快捷导航 */
.blog-category-list {
  position: relative;
  padding: 6px 0 8px;
}

.nav-active-indicator {
  position: absolute;
  left: 13px;
  width: 0;
  height: 12px;
  border-inline-start: 3px solid var(--bomaos-color-primary);
  border-radius: 999px;
  transform: translate(-50%, -50%);
  pointer-events: none;
  transition:
      top 0.32s cubic-bezier(0.4, 0, 0.2, 1),
      height 0.32s cubic-bezier(0.4, 0, 0.2, 1),
      opacity 0.2s ease;
}

.nav-item {
  position: relative;
  display: flex;
  align-items: center;
  margin: 2px 8px;
  padding: 10px;
  border: 0;
  border-radius: 12px;
  color: var(--bomaos-color-dark);
  cursor: pointer;
  transition: background-color 0.18s ease, color 0.18s ease;

  &:hover {
    background-color: var(--bomaos-hover-color);
  }

  &.active {
    background-color: var(--bomaos-color-2);
    color: var(--bomaos-color-primary);

    .nav-cell__title > div:first-child {
      font-weight: 600 !important;
    }
  }

  &.disabled {
    pointer-events: none; /* 禁止点击 */
  }

  .cover {
    width: 28px;
    display: flex;
    align-items: center;
  }

  .nav-cell__title {
    margin-left: 9px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    width: 100%;
    min-width: 0;
  }
}

:deep(.article-count) {
  --n-color: var(--bomaos-gray-2);
  --n-text-color: var(--bomaos-text-color-2);
  --n-border: none;
  flex: none;
  height: 20px;
  padding: 0 7px;
  border-radius: 999px;
  font-size: 11px;
  line-height: 20px;
}
</style>
