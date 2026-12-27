<script setup lang="ts">
import type { CategoryArticleDto } from '~/api/content/article-category/model';
import { listArticles } from '~/api/content/article';
import type { StoreSetting } from '~/api/settings/store-setting/model';
import { useSettingStore } from '~/store/useSettingStore';

const setting = useSettingStore().setting as StoreSetting;

const active = ref(0);
const categories = ref<CategoryArticleDto[]>([]);
const blogTabsRef = ref<HTMLElement | null>(null);
const blogTabsIndicatorRef = ref<HTMLElement | null>(null);
const { ready: blogTabsIndicatorReady } = useJellyIndicator(
    blogTabsRef,
    blogTabsIndicatorRef,
    active,
    { buttonSelector: '.blog-tab-btn' }
);

await useAsyncData('read_article_list', async () => {
  try {
    return await listArticles();
  } catch (error) {
    console.error(error);
    return [] as CategoryArticleDto[];
  }
}).then((d) => {
  categories.value = Array.isArray(d.data.value)
    ? (d.data.value as CategoryArticleDto[])
    : [];
});

const helpDescription = computed(() =>
  String(setting.helpDescription || '').trim()
);
const showHelpDescription = computed(() => !!helpDescription.value);

const articleCountOf = (item: CategoryArticleDto) => {
  const count = Number(item.articleCount);
  if (Number.isFinite(count) && count > 0) {
    return count;
  }
  return item.articleDtoList?.length ?? 0;
};

useHead({
  title: '我的帮助 - ' + setting.description,
  meta: [
    { name: 'Keywords', content: setting.keywords },
    { name: 'description', content: setting.description }
  ]
});
</script>

<template>
  <div class="mobile-blog-page">
    <div class="blog-overview">

      <section v-if="showHelpDescription" class="blog-intro-card">
        <div class="blog-intro-card__head">
          <span class="blog-intro-card__icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor"
                 stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <circle cx="12" cy="12" r="9"/>
              <path d="M9.5 9a2.5 2.5 0 1 1 4.2 1.8c-.9.7-1.7 1.3-1.7 2.7M12 17h.01"/>
            </svg>
          </span>
          <div class="blog-intro-card__title-wrap">
            <h2>帮助说明</h2>
            <p>使用指南与常见问题说明</p>
          </div>
        </div>
        <div class="blog-intro-card__body">
          <common-view-md :content="helpDescription"/>
        </div>
      </section>
    </div>

    <template v-if="categories.length">
      <div class="blog-tabs">
        <div class="blog-tabs__nav-wrap">
          <div
              ref="blogTabsRef"
              class="blog-tabs__nav"
              :class="{ 'is-jelly-ready': blogTabsIndicatorReady }"
              role="tablist"
              aria-label="帮助分类"
          >
            <span ref="blogTabsIndicatorRef" class="blog-tabs__indicator" aria-hidden="true"/>
            <button
                v-for="(item, index) in categories"
                :key="item.id ?? item.name"
                type="button"
                role="tab"
                class="blog-tab-btn"
                :class="{ active: active === index }"
                :aria-selected="active === index"
                @click="active = index"
            >
              <span class="blog-tab-title">
                <span>{{ item.name }}</span>
                <span v-if="articleCountOf(item) > 0" class="blog-tab-count">
                  {{ articleCountOf(item) }}
                </span>
              </span>
            </button>
          </div>
        </div>

        <div class="blog-tabs__panels">
          <div
              v-for="(item, index) in categories"
              :key="(item.id ?? item.name) + '-panel'"
              v-show="active === index"
              class="blog-tabs__panel"
              :class="{ 'bomaos-tab-panel': active === index }"
              role="tabpanel"
          >
            <div class="blog-article-list">
              <template v-if="item.articleDtoList?.length">
                <mobile-blog-article-item
                    v-for="article in item.articleDtoList"
                    :key="article.id"
                    :article="article"
                />
              </template>
              <div v-else class="blog-empty">
                <span class="blog-empty__icon" aria-hidden="true">
                  <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor"
                       stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M5 4.5h10a3 3 0 0 1 3 3V20H8a3 3 0 0 1-3-3V4.5Z"/>
                    <path d="M5 16.5A2.5 2.5 0 0 1 7.5 14H18"/>
                    <path d="M9 8.5h5"/>
                  </svg>
                </span>
                <p class="blog-empty__title">该分类暂无文章</p>
                <p class="blog-empty__desc">更多帮助内容正在整理中</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </template>

    <div v-else class="blog-empty blog-empty--page">
      <span class="blog-empty__icon" aria-hidden="true">
        <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor"
             stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
          <path d="M5 4.5h10a3 3 0 0 1 3 3V20H8a3 3 0 0 1-3-3V4.5Z"/>
          <path d="M5 16.5A2.5 2.5 0 0 1 7.5 14H18"/>
          <path d="M9 8.5h5"/>
        </svg>
      </span>
      <p class="blog-empty__title">暂无帮助文章</p>
      <p class="blog-empty__desc">更多帮助内容正在整理中</p>
    </div>
  </div>
</template>

<style scoped lang="less">
.mobile-blog-page {
  box-sizing: border-box;
  min-height: 100%;
  background: var(--bomaos-back);
}

.blog-overview {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 14px 15px 12px;
  background: var(--bomaos-background-color);
}

.blog-intro-card {
  padding: 14px;
  border: var(--bomaos-border-color);
  border-radius: 18px;
  background: var(--bomaos-background-color);
}

.blog-intro-card__head {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 10px;
}

.blog-intro-card__icon {
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  border-radius: 11px;
  background: var(--bomaos-color-1);
  color: var(--bomaos-color-primary);
}

.blog-intro-card__title-wrap {
  min-width: 0;

  h2 {
    margin: 0;
    color: var(--bomaos-text-color);
    font-size: 15px;
    font-weight: 700;
    line-height: 1.4;
  }

  p {
    margin: 2px 0 0;
    color: var(--bomaos-text-color-2);
    font-size: 11px;
    line-height: 1.45;
  }
}

.blog-intro-card__body {
  color: var(--bomaos-text-color-2);
  font-size: 12px;
  line-height: 1.7;
  overflow-wrap: anywhere;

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

  :deep(.markdown-body p) {
    margin: 0 0 6px;

    &:last-child {
      margin-bottom: 0;
    }
  }
}


.blog-tabs {
  display: block;
}

.blog-tabs__nav-wrap {
  position: sticky;
  top: 0;
  z-index: 20;
  padding: 9px 12px 8px;
  border-top: 0;
  border-bottom: 1px solid color-mix(in srgb, var(--bomaos-text-color) 9%, transparent);
  background: linear-gradient(
    180deg,
    color-mix(in srgb, var(--bomaos-background-color) 84%, transparent) 0%,
    color-mix(in srgb, var(--bomaos-background-color) 66%, transparent) 100%
  );
  -webkit-backdrop-filter: blur(18px) saturate(160%);
  backdrop-filter: blur(18px) saturate(160%);
}

.blog-tabs__nav {
  position: relative;
  isolation: isolate;
  display: flex;
  align-items: center;
  gap: 8px;
  overflow-x: auto;
  scrollbar-width: none;

  &::-webkit-scrollbar {
    display: none;
  }
}

.blog-tabs__indicator {
  position: absolute;
  top: 0;
  left: 0;
  z-index: 0;
  border-radius: 999px;
  background: linear-gradient(135deg, var(--bg-gradient-from) 0%, var(--bg-gradient-to) 100%);
  box-shadow: 0 6px 14px -8px color-mix(in srgb, var(--bg-gradient-from) 75%, transparent);
  opacity: 0;
  pointer-events: none;
  will-change: transform;
}

.blog-tabs__nav.is-jelly-ready .blog-tabs__indicator {
  opacity: 1;
}

.blog-tab-btn {
  position: relative;
  z-index: 1;
  display: inline-flex;
  flex: 0 0 auto;
  align-items: center;
  height: 34px;
  padding: 0 12px;
  border: var(--bomaos-border-color);
  border-radius: 999px;
  background: var(--bomaos-background-color);
  color: var(--bomaos-text-color-2);
  font-family: inherit;
  font-size: 13px;
  font-weight: 500;
  line-height: 1;
  white-space: nowrap;
  cursor: pointer;
  transition:
    color 0.2s ease,
    background-color 0.2s ease,
    box-shadow 0.2s ease;
  -webkit-tap-highlight-color: transparent;

  &.active {
    border-color: transparent;
    background: linear-gradient(135deg, var(--bg-gradient-from) 0%, var(--bg-gradient-to) 100%);
    box-shadow: 0 6px 14px -8px color-mix(in srgb, var(--bg-gradient-from) 75%, transparent);
    color: #fff;
    font-weight: 600;

    .blog-tab-count {
      background: rgba(255, 255, 255, 0.24);
      color: #fff;
    }
  }
}

.blog-tabs__nav.is-jelly-ready .blog-tab-btn.active {
  background: transparent;
  box-shadow: none;
}

.blog-tab-title {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  white-space: nowrap;
}

.blog-tab-count {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
  min-width: 16px;
  height: 16px;
  padding: 0 4px;
  border-radius: 999px;
  background: var(--bomaos-color-3);
  color: var(--bomaos-text-color-2);
  font-size: 10px;
  font-variant-numeric: tabular-nums;
  font-weight: 600;
  line-height: 1;
}

.blog-article-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 12px 15px 24px;
}

.blog-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 40px 16px;
  text-align: center;

  &--page {
    margin: 14px 15px 24px;
    border: var(--bomaos-border-color);
    border-radius: 18px;
    background: var(--bomaos-background-color);
  }
}

.blog-empty__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 56px;
  height: 56px;
  border-radius: 18px;
  background: var(--bomaos-color-1);
  color: var(--bomaos-color-primary);
}

.blog-empty__title {
  margin: 12px 0 0;
  color: var(--bomaos-text-color);
  font-size: 14px;
  font-weight: 600;
  line-height: 1.4;
}

.blog-empty__desc {
  margin: 4px 0 0;
  color: var(--bomaos-text-color-2);
  font-size: 11px;
  line-height: 1.5;
}
</style>
