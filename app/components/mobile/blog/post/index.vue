<script setup lang="ts">
import type { Article } from '~/api/content/article/model';
import { getArticle } from '~/api/content/article';
import { onBeforeUnmount, onMounted, ref } from 'vue';
// 1. 引入css
import 'xgplayer/dist/index.min.css';
import 'xgplayer/es/plugins/danmu/index.css';
// 仅引入类型，播放器在视频文章中通过动态 import 加载，文本文章不加载 xgplayer
import type PresetPlayer from 'xgplayer';

const props = defineProps<{
  // 文章id
  articleId?: number;
}>();

// 视频组件
let player: PresetPlayer | null = null;

const article = ref<Article>({});
// 后台上传视频后不一定同步开启 isVideo，以 videoUrl 是否为空作为播放依据
const hasVideo = computed(() => !!article.value.videoUrl);
const showCover = computed(() => !!article.value.cover && !hasVideo.value);
// 用背景图渲染封面：图片加载失败时不会出现浏览器的破图图标
const coverStyle = computed(() =>
  article.value.cover
    ? { backgroundImage: `url("${article.value.cover}")` }
    : undefined
);

const {
  categoryName,
  relatedArticles,
  prevArticle,
  nextArticle,
  readingMinutes,
  formattedDate,
  copyShareUrl,
  formatArticleDate
} = useArticleDetail(article);

/**
 * 获取文章内容
 * @param id
 */
const articleResponse = await useAsyncData(
  `read_article_${props.articleId}`,
  async () => {
    try {
      return await getArticle(props.articleId as unknown as number);
    } catch (error) {
      console.error(error);
      return null;
    }
  }
);
// 不要在 .then 回调里调用 Nuxt composable：回调执行时 Nuxt 上下文已丢失
article.value = (articleResponse.data.value ?? {}) as Article;
if (import.meta.server && !article.value.id) {
  setResponseStatus(404);
}

let disposed = false;

onMounted(async () => {
  // 只有带视频地址的文章才加载播放器，文本文章不再请求 xgplayer 依赖
  if (!hasVideo.value || !article.value.videoUrl) {
    return;
  }
  try {
    const [Player] = await Promise.all([
      import('xgplayer'),
      import('xgplayer-mp4')
    ]);
    if (disposed) {
      return;
    }
    player = new Player.default({
      id: 'video',
      controls: {
        autoHide: true
      },
      fluid: true,
      autoplay: false,
      volume: 0.3,
      url: article.value.videoUrl,
      poster: article.value.videoCover || article.value.cover,
      playsinline: true,
      height: '100%',
      width: '100%'
    });
  } catch (e) {
    console.warn('视频播放器加载失败', e);
  }
});

onBeforeUnmount(() => {
  disposed = true;
  player?.destroy();
  player = null;
});

useArticleSeo({ article });

useHead({
  meta: [
    {
      name: 'referrer',
      content: 'no-referrer'
    }
  ]
});
</script>

<template>
  <div class="mobile-article-page">
    <template v-if="article.id">
      <div class="article-toolbar">
        <button
            type="button"
            class="article-share-btn"
            aria-label="复制文章链接"
            @click="copyShareUrl"
        >
          <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor"
               stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <circle cx="18" cy="5" r="2.5"/>
            <circle cx="6" cy="12" r="2.5"/>
            <circle cx="18" cy="19" r="2.5"/>
            <path d="m8.2 10.8 7.6-4.4M8.2 13.2l7.6 4.4"/>
          </svg>
          分享文章
        </button>
      </div>

      <article class="article-card">
        <div
            v-if="showCover"
            class="article-cover"
            role="img"
            :aria-label="article.title"
        >
          <div class="article-cover__image" :style="coverStyle"></div>
          <div class="article-cover__shade"></div>
        </div>

        <div class="article-head" :class="{ 'has-cover': showCover }">
          <svg v-if="!showCover" class="article-head__deco" viewBox="0 0 24 24" fill="none"
               stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"
               aria-hidden="true">
            <path d="M5 5h9a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3V5Z"/>
            <path d="M5 16a2.5 2.5 0 0 1 2.5-2.5H17"/>
            <path d="M9 9h4"/>
          </svg>

          <div v-if="categoryName || article.isPinned === 1 || hasVideo" class="article-chips">
            <span v-if="categoryName" class="article-chip article-chip--category">
              {{ categoryName }}
            </span>
            <span v-if="article.isPinned === 1" class="article-chip article-chip--pinned">
              置顶
            </span>
            <span v-if="hasVideo" class="article-chip article-chip--video">
              视频
            </span>
          </div>

          <h1 class="article-title">{{ article.title }}</h1>

          <div class="article-meta">
            <span v-if="formattedDate" class="article-meta__item">
              <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor"
                   stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <rect x="4" y="5" width="16" height="15" rx="2.5"/>
                <path d="M8 3v4M16 3v4M4 10h16"/>
              </svg>
              {{ formattedDate }}
            </span>
            <span class="article-meta__item">
              <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor"
                   stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M2.5 12s3.5-6.5 9.5-6.5S21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z"/>
                <circle cx="12" cy="12" r="2.5"/>
              </svg>
              {{ article.seeNumber ?? 0 }} 阅读
            </span>
            <span class="article-meta__item">
              <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor"
                   stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <circle cx="12" cy="12" r="9"/>
                <path d="M12 7.5V12l3 1.8"/>
              </svg>
              {{ readingMinutes }} 分钟
            </span>
          </div>

          <div v-if="article.summary" class="article-lead">
            <span class="article-lead__label">摘要</span>
            <p>{{ article.summary }}</p>
          </div>
        </div>

        <div v-if="hasVideo" class="article-video">
          <div id="video"></div>
        </div>
      </article>

      <section class="article-content-card">
        <div class="article-content">
          <common-view-md :content="article.content as string" demote-h1/>
        </div>

        <div class="article-end">
          <div class="article-note">
            <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor"
                 stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <circle cx="12" cy="12" r="9"/>
              <path d="M12 11v5M12 8h.01"/>
            </svg>
            <span>本文章为原创作品，如转载请注明出处，谢谢您的支持。</span>
          </div>
          <button type="button" class="article-copy-btn" @click="copyShareUrl">
            <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor"
                 stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M10 13a5 5 0 0 0 7.1.1l2-2a5 5 0 0 0-7.1-7.1l-1.1 1.1"/>
              <path d="M14 11a5 5 0 0 0-7.1-.1l-2 2A5 5 0 0 0 12 20l1.1-1.1"/>
            </svg>
            复制文章链接
          </button>
        </div>
      </section>

      <nav v-if="prevArticle || nextArticle" class="article-turning" aria-label="上下篇">
        <nuxt-link
            v-if="prevArticle"
            class="turning-card"
            :to="'/post/' + prevArticle.id"
        >
          <span class="turning-label">
            <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor"
                 stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="m15 6-6 6 6 6"/>
            </svg>
            上一篇
          </span>
          <span class="turning-title">{{ prevArticle.title }}</span>
        </nuxt-link>
        <nuxt-link
            v-if="nextArticle"
            class="turning-card turning-card--next"
            :to="'/post/' + nextArticle.id"
        >
          <span class="turning-label">
            下一篇
            <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor"
                 stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="m9 6 6 6-6 6"/>
            </svg>
          </span>
          <span class="turning-title">{{ nextArticle.title }}</span>
        </nuxt-link>
      </nav>

      <section v-if="relatedArticles.length" class="related-card">
        <div class="related-card__head">
          <h2 class="section-title">相关文章</h2>
          <span class="section-sub">继续阅读</span>
        </div>
        <div class="related-list">
          <nuxt-link
              v-for="(item, index) in relatedArticles"
              :key="item.id"
              class="related-item"
              :to="'/post/' + item.id"
          >
            <span class="related-item__index">
              {{ String(index + 1).padStart(2, '0') }}
            </span>
            <div class="related-item__main">
              <h3 class="related-item__title">{{ item.title }}</h3>
              <div class="related-item__meta">
                <span>{{ formatArticleDate(item.createTime) }}</span>
                <span class="related-item__dot"></span>
                <span>{{ item.seeNumber ?? 0 }} 次阅读</span>
              </div>
            </div>
            <div v-if="item.cover" class="related-item__cover">
              <van-image
                  width="100%"
                  height="100%"
                  fit="cover"
                  :src="item.cover"
                  :lazy-load="true"
                  :icon-size="12"
              />
            </div>
          </nuxt-link>
        </div>
      </section>
    </template>

    <div v-else class="article-state-card">
      <span class="article-state-card__icon" aria-hidden="true">
        <svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor"
             stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
          <path d="M5 4.5h9a3 3 0 0 1 3 3V20H8a3 3 0 0 1-3-3V4.5Z"/>
          <path d="M5 16a2.5 2.5 0 0 1 2.5-2.5H17"/>
          <path d="m9.5 9.5 1.5 1.5 3-3"/>
        </svg>
      </span>
      <h2>文章不存在或已下架</h2>
      <p>该文章可能已被删除，去看看帮助中心的其他内容吧。</p>
      <nuxt-link to="/blog" class="article-state-card__btn">
        返回帮助中心
      </nuxt-link>
    </div>
  </div>
</template>

<style scoped lang="less">
.mobile-article-page {
  display: flex;
  flex-direction: column;
  gap: 12px;
  box-sizing: border-box;
  min-height: 100%;
  padding: 14px 15px 24px;
  background: var(--bomaos-back);
}

.article-toolbar {
  display: flex;
  align-items: center;
  justify-content: flex-end;
}

.article-share-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 30px;
  padding: 0 11px;
  border: var(--bomaos-border-color);
  border-radius: 999px;
  background: var(--bomaos-background-color);
  color: var(--bomaos-text-color-2);
  font-family: inherit;
  font-size: 12px;
  font-weight: 500;
  line-height: 1;
  cursor: pointer;
  transition: color 0.18s ease, background-color 0.18s ease;
  -webkit-tap-highlight-color: transparent;

  &:active {
    background: var(--bomaos-color-2);
    color: var(--bomaos-color-primary);
  }
}

.article-card,
.article-content-card,
.related-card,
.article-state-card {
  overflow: hidden;
  border: var(--bomaos-border-color);
  border-radius: 18px;
  background: var(--bomaos-background-color);
}

/* 封面：背景图加载失败时显示渐变底色，不会出现破图图标 */
.article-cover {
  position: relative;
  width: 100%;
  height: 188px;
  overflow: hidden;
  background:
    radial-gradient(
      120% 160% at 100% 0%,
      var(--bomaos-color-1) 0%,
      transparent 55%
    ),
    linear-gradient(120deg, var(--bomaos-color-2), var(--bomaos-color-3));
}

.article-cover__image {
  position: absolute;
  inset: 0;
  background-position: center;
  background-repeat: no-repeat;
  background-size: cover;
}

.article-cover__shade {
  position: absolute;
  inset: 0;
  background: linear-gradient(
    180deg,
    rgba(0, 0, 0, 0) 50%,
    rgba(0, 0, 0, 0.12) 100%
  );
  pointer-events: none;
}

/* 标题区域 */
.article-head {
  position: relative;
  overflow: hidden;
  padding: 16px;
  background:
    radial-gradient(
      110% 90% at 100% 0%,
      var(--bomaos-color-2) 0%,
      transparent 62%
    );

  &.has-cover {
    background: var(--bomaos-background-color);
  }
}

.article-head__deco {
  position: absolute;
  top: 12px;
  right: 10px;
  width: 86px;
  height: 86px;
  color: var(--bomaos-color-primary);
  opacity: 0.07;
  pointer-events: none;
}

.article-chips {
  position: relative;
  z-index: 1;
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-bottom: 9px;
}

.article-chip {
  display: inline-flex;
  align-items: center;
  padding: 2px 8px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 600;
  line-height: 1.5;
}

.article-chip--category {
  background: var(--bomaos-color-1);
  color: var(--bomaos-color-primary);
}

.article-chip--pinned {
  background: color-mix(in srgb, #f59e0b 14%, transparent);
  color: #d97706;
}

.article-chip--video {
  background: color-mix(in srgb, #3b82f6 13%, transparent);
  color: #2563eb;
}

html.dark .article-chip--pinned {
  color: #fbbf24;
}

html.dark .article-chip--video {
  color: #60a5fa;
}

.article-title {
  position: relative;
  z-index: 1;
  margin: 0;
  color: var(--bomaos-text-color);
  font-size: 20px;
  font-weight: 700;
  line-height: 1.45;
  overflow-wrap: anywhere;
}

.article-meta {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px 12px;
  margin-top: 10px;
  color: var(--bomaos-text-color-2);
  font-size: 12px;
  line-height: 1.5;
}

.article-meta__item {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-variant-numeric: tabular-nums;

  svg {
    flex-shrink: 0;
    opacity: 0.8;
  }
}

.article-lead {
  position: relative;
  z-index: 1;
  margin-top: 13px;
  padding: 11px 12px 11px 14px;
  border-left: 3px solid var(--bomaos-color-primary);
  border-radius: 10px;
  background: var(--bomaos-color-2);
  color: var(--bomaos-text-color-2);
  font-size: 13px;
  line-height: 1.75;

  p {
    margin: 4px 0 0;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }
}

.article-lead__label {
  display: inline-block;
  color: var(--bomaos-color-primary);
  font-size: 11px;
  font-weight: 600;
  line-height: 1.4;
}

/* 视频 */
.article-video {
  margin: 0 16px 16px;
  overflow: hidden;
  border-radius: 14px;
  background: var(--bomaos-video-placeholder);
  aspect-ratio: 16 / 9;

  #video {
    width: 100%;
    height: 100%;
  }
}

:deep(.xgplayer .xgplayer-poster) {
  position: absolute;
  left: 0;
  top: 0;
  width: 100%;
  height: 100%;
  background-size: cover;
  background-position: 50%;
}

/* 正文 */
.article-content-card {
  padding: 16px 16px 16px;
}

.article-content {
  :deep(.markdown-body) {
    color: var(--bomaos-text-color);
    font-size: 15px;
    line-height: 1.85;
    word-break: break-word;

    p {
      margin: 10px 0;
    }

    h1,
    h2,
    h3,
    h4,
    h5,
    h6 {
      color: var(--bomaos-text-color);
    }

    h2 {
      margin: 22px 0 12px;
      font-size: 18px;
      line-height: 1.5;
    }

    h3 {
      margin: 18px 0 10px;
      font-size: 16px;
    }

    h4 {
      margin: 16px 0 8px;
      font-size: 15px;
    }

    ul,
    ol {
      margin: 10px 0;
      padding-left: 20px;
    }

    li {
      margin: 5px 0;
    }

    a {
      color: var(--bomaos-color-link);
    }

    a:hover {
      text-decoration: underline;
    }

    img {
      display: block;
      max-width: 100%;
      margin: 14px auto;
      border-radius: 10px;
    }

    blockquote {
      margin: 14px 0;
      padding: 10px 12px;
      border-left: 3px solid var(--bomaos-color-primary);
      border-radius: 8px;
      background: var(--bomaos-color-2);
      color: var(--bomaos-text-color-2);
    }

    table {
      display: table;
      width: 100%;
      margin: 14px 0;
    }

    th,
    td {
      padding: 6px 10px;
    }

    :not(pre) > code {
      padding: 2px 5px;
      border-radius: 4px;
      background: var(--bomaos-color-2);
      color: var(--bomaos-color-primary-text);
      font-size: 0.92em;
    }

    hr {
      margin: 20px 0;
    }
  }
}

/* 文末 */
.article-end {
  margin-top: 18px;
  padding-top: 14px;
  border-top: 1px dashed color-mix(in srgb, var(--bomaos-text-color) 14%, transparent);
}

.article-note {
  display: flex;
  align-items: flex-start;
  gap: 7px;
  padding: 10px 12px;
  border-radius: 11px;
  background: var(--bomaos-gray-1);
  color: var(--bomaos-text-color-2);
  font-size: 12px;
  line-height: 1.65;

  svg {
    flex-shrink: 0;
    margin-top: 2px;
    color: var(--bomaos-color-primary);
  }
}

.article-copy-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  box-sizing: border-box;
  width: 100%;
  height: 42px;
  margin-top: 12px;
  border: 1px solid var(--bomaos-color-primary-border);
  border-radius: 12px;
  background: var(--bomaos-color-1);
  color: var(--bomaos-color-primary);
  font-family: inherit;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  transition: opacity 0.15s ease;
  -webkit-tap-highlight-color: transparent;

  &:active {
    opacity: 0.88;
  }
}

/* 上一篇 / 下一篇 */
.article-turning {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}

.turning-card {
  display: flex;
  flex-direction: column;
  gap: 6px;
  box-sizing: border-box;
  min-width: 0;
  padding: 12px;
  border: var(--bomaos-border-color);
  border-radius: 16px;
  background: var(--bomaos-background-color);
  color: var(--bomaos-text-color);
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.03);
  text-decoration: none;
  transition: transform 0.15s ease, opacity 0.15s ease;
  -webkit-tap-highlight-color: transparent;

  &:only-child {
    grid-column: 1 / -1;
  }

  &:active {
    opacity: 0.94;
    transform: scale(0.995);
  }

  &--next {
    align-items: flex-end;
    text-align: right;

    .turning-label {
      justify-content: flex-end;
    }
  }
}

.turning-label {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  color: var(--bomaos-text-color-2);
  font-size: 11px;
  line-height: 1.4;
}

.turning-title {
  display: -webkit-box;
  overflow: hidden;
  color: var(--bomaos-text-color);
  font-size: 13px;
  font-weight: 600;
  line-height: 1.5;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  overflow-wrap: anywhere;
}

/* 相关文章 */
.related-card {
  padding: 14px;
}

.related-card__head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 10px;
}

.section-title {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0;
  color: var(--bomaos-text-color);
  font-size: 15px;
  font-weight: 700;
  line-height: 1.4;

  &::before {
    content: "";
    width: 4px;
    height: 15px;
    border-radius: 999px;
    background: linear-gradient(180deg, var(--bg-gradient-from), var(--bg-gradient-to));
  }
}

.section-sub {
  color: var(--bomaos-text-color-2);
  font-size: 11px;
  line-height: 1.4;
}

.related-list {
  display: flex;
  flex-direction: column;
  gap: 7px;
}

.related-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px;
  border: 1px solid transparent;
  border-radius: 12px;
  background: var(--bomaos-gray-1);
  color: var(--bomaos-text-color);
  text-decoration: none;
  transition: border-color 0.18s ease, background-color 0.18s ease;

  &:active {
    border-color: var(--bomaos-color-primary-border);
    background: var(--bomaos-color-2);
  }
}

.related-item__index {
  display: flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  border-radius: 7px;
  background: var(--bomaos-color-1);
  color: var(--bomaos-color-primary);
  font-size: 11px;
  font-variant-numeric: tabular-nums;
  font-weight: 700;
  line-height: 1;
}

.related-item__main {
  flex: 1;
  min-width: 0;
}

.related-item__title {
  display: -webkit-box;
  margin: 0;
  overflow: hidden;
  color: var(--bomaos-text-color);
  font-size: 13px;
  font-weight: 600;
  line-height: 1.5;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  overflow-wrap: anywhere;
}

.related-item__meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 5px 7px;
  margin-top: 5px;
  color: var(--bomaos-text-color-2);
  font-size: 10px;
  line-height: 1.4;
}

.related-item__dot {
  width: 3px;
  height: 3px;
  border-radius: 50%;
  background: var(--bomaos-gray-5);
}

.related-item__cover {
  flex: none;
  width: 62px;
  height: 48px;
  overflow: hidden;
  border-radius: 9px;
  background: var(--bomaos-gray-2);

  :deep(.van-image),
  :deep(.van-image img) {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
}

/* 404 / 空状态 */
.article-state-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 46px 22px;
  text-align: center;
}

.article-state-card__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 64px;
  height: 64px;
  border-radius: 20px;
  background: var(--bomaos-color-1);
  color: var(--bomaos-color-primary);
}

.article-state-card h2 {
  margin: 14px 0 0;
  color: var(--bomaos-text-color);
  font-size: 16px;
  font-weight: 700;
  line-height: 1.4;
}

.article-state-card p {
  margin: 6px 0 0;
  color: var(--bomaos-text-color-2);
  font-size: 12px;
  line-height: 1.6;
}

.article-state-card__btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  height: 38px;
  margin-top: 18px;
  padding: 0 20px;
  border-radius: 11px;
  background: linear-gradient(135deg, var(--bg-gradient-from) 0%, var(--bg-gradient-to) 100%);
  color: #fff;
  font-size: 13px;
  font-weight: 600;
  text-decoration: none;
}
</style>
