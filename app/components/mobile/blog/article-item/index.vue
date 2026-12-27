<script setup lang="ts">
import type { ArticleDto } from '~/api/content/article/model';

const dayjs = useDayjs();

const props = defineProps<{
  article?: ArticleDto;
}>();

const formattedDate = computed(() => {
  const value = props.article?.createTime;
  if (!value) {
    return '';
  }
  const date = dayjs(value);
  if (!date.isValid()) {
    return String(value);
  }
  return date.format('YYYY-MM-DD');
});
</script>

<template>
  <nuxt-link
      class="blog-article-card"
      :to="'/post/' + article?.id"
  >
    <div class="blog-article-card__main">
      <div class="blog-article-card__title-row">
        <span v-if="article?.isPinned === 1" class="blog-article-card__pin">置顶</span>
        <h3 class="blog-article-card__title">{{ article?.title }}</h3>
      </div>
      <p v-if="article?.summary" class="blog-article-card__summary">
        {{ article.summary }}
      </p>
      <div class="blog-article-card__meta">
        <span v-if="formattedDate" class="blog-meta-item">
          <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor"
               stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <rect x="4" y="5" width="16" height="15" rx="2.5"/>
            <path d="M8 3v4M16 3v4M4 10h16"/>
          </svg>
          {{ formattedDate }}
        </span>
        <span class="blog-meta-item">
          <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor"
               stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M2.5 12s3.5-6.5 9.5-6.5S21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z"/>
            <circle cx="12" cy="12" r="2.5"/>
          </svg>
          {{ article?.seeNumber ?? 0 }}
        </span>
      </div>
    </div>

    <div class="blog-article-card__cover" :class="{ 'is-empty': !article?.cover }">
      <van-image
          v-if="article?.cover"
          width="100%"
          height="100%"
          fit="cover"
          :src="article.cover"
          :lazy-load="true"
          :icon-size="14"
      >
        <template #loading>
          <van-loading type="spinner" size="16"/>
        </template>
      </van-image>
      <span v-else class="blog-article-card__cover-icon" aria-hidden="true">
        <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor"
             stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
          <path d="M6 4h9a3 3 0 0 1 3 3v13H9a3 3 0 0 1-3-3V4Z"/>
          <path d="M6 15.5A2.5 2.5 0 0 1 8.5 13H18"/>
          <path d="M10 8h4"/>
        </svg>
      </span>
    </div>
  </nuxt-link>
</template>

<style scoped lang="less">
.blog-article-card {
  display: flex;
  align-items: stretch;
  gap: 12px;
  box-sizing: border-box;
  padding: 13px;
  border: var(--bomaos-border-color);
  border-radius: 16px;
  background: var(--bomaos-background-color);
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.03);
  color: var(--bomaos-text-color);
  text-decoration: none;
  transition: transform 0.15s ease, opacity 0.15s ease;
  -webkit-tap-highlight-color: transparent;

  &:active {
    opacity: 0.94;
    transform: scale(0.995);
  }
}

.blog-article-card__main {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
}

.blog-article-card__title-row {
  display: flex;
  align-items: flex-start;
  gap: 6px;
}

.blog-article-card__pin {
  flex-shrink: 0;
  margin-top: 2px;
  padding: 1px 6px;
  border-radius: 5px;
  background: var(--bomaos-color-1);
  color: var(--bomaos-color-primary);
  font-size: 10px;
  font-weight: 600;
  line-height: 1.5;
}

.blog-article-card__title {
  display: -webkit-box;
  margin: 0;
  overflow: hidden;
  color: var(--bomaos-text-color);
  font-size: 15px;
  font-weight: 600;
  line-height: 1.45;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  overflow-wrap: anywhere;
}

.blog-article-card__summary {
  display: -webkit-box;
  margin: 5px 0 0;
  overflow: hidden;
  color: var(--bomaos-text-color-2);
  font-size: 12px;
  line-height: 1.55;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  overflow-wrap: anywhere;
}

.blog-article-card__meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: auto;
  padding-top: 8px;
  color: var(--bomaos-text-color-2);
  font-size: 11px;
  line-height: 1.4;
}

.blog-meta-item {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-variant-numeric: tabular-nums;

  svg {
    flex-shrink: 0;
    opacity: 0.8;
  }
}

.blog-article-card__cover {
  display: flex;
  flex: 0 0 96px;
  align-items: center;
  justify-content: center;
  width: 96px;
  height: 74px;
  overflow: hidden;
  border-radius: 12px;
  background: var(--bomaos-gray-2);

  :deep(.van-image) {
    display: block;
    width: 100%;
    height: 100%;
  }

  :deep(.van-image img) {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
  }

  &.is-empty {
    background: linear-gradient(135deg, var(--bomaos-color-1), var(--bomaos-surface-2));
  }
}

.blog-article-card__cover-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: var(--bomaos-color-primary);
}
</style>
