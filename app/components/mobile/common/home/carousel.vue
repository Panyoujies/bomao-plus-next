<script setup lang="ts">
import { NCarouselItem } from 'naive-ui';
import type { CarouselItem } from '~/api/carousel';
import {
  fetchMobileHomeCarousels,
  MOBILE_HOME_CAROUSEL_AVAILABLE_KEY,
  MOBILE_HOME_CAROUSEL_KEY
} from '~/composables/useMobileHomeCarousel';
import { useSettingStore } from '~/store/useSettingStore';

const settingStore = useSettingStore();
const homeCarouselLayout = computed(
  () => Number(settingStore.setting?.homeCarouselLayout ?? 0)
);
const carouselIsCard = computed(() => homeCarouselLayout.value === 2);
const carouselShowText = computed(() => homeCarouselLayout.value === 0);

const route = useRoute();
const available = useState<boolean>(
  MOBILE_HOME_CAROUSEL_AVAILABLE_KEY,
  () => false
);

const { data: carouselData, refresh } = await useAsyncData(
  MOBILE_HOME_CAROUSEL_KEY,
  fetchMobileHomeCarousels
);

const carouselItems = computed<CarouselItem[]>(() => carouselData.value ?? []);
const displayItems = computed(() =>
  carouselItems.value.filter((item) => !!item.image || !!item.video)
);

/* 轮播数据刷新为空时同步回退为基础 header */
watch(
  () => displayItems.value.length > 0,
  (hasItems) => {
    if (route.path === '/' || route.path === '') {
      available.value = hasItems;
    }
  },
  { immediate: true }
);

const isExternalLink = (link?: string) => /^https?:\/\//i.test(String(link ?? ''));

/* 后台关闭「显示文本」后，仅展示图片，不渲染文案和底部遮罩 */
const shouldShowText = (item: CarouselItem) =>
  Number(item.showText ?? 1) !== 0 &&
  !!(item.subtitle || item.title || item.info);

const handleSlideClick = (event: MouseEvent, item: CarouselItem) => {
  const link = String(item.link ?? '').trim();
  if (!link) {
    event.preventDefault();
    return;
  }
  if (isExternalLink(link)) {
    return;
  }
  event.preventDefault();
  void navigateTo(link);
};

defineExpose({ refresh });
</script>

<template>
  <div v-if="displayItems.length" class="mobile-carousel-card">
    <n-carousel
      class="mobile-carousel"
      :class="{ 'mobile-carousel--card': carouselIsCard }"
      :effect="carouselIsCard ? 'card' : 'slide'"
      :centered-slides="carouselIsCard"
      :slides-per-view="carouselIsCard ? 'auto' : 1"
      :space-between="carouselIsCard ? 0 : 20"
      draggable
      :autoplay="displayItems.length > 1"
      :loop="displayItems.length > 1"
      :interval="5000"
      :show-dots="displayItems.length > 1"
    >
      <n-carousel-item
        v-for="(item, index) in displayItems"
        :key="item.id ?? index"
        class="mobile-carousel__item"
        :style="{ width: carouselIsCard ? '82%' : '100%' }"
      >
        <a
          :href="item.link || undefined"
          :target="item.link && isExternalLink(item.link) ? '_blank' : undefined"
          :rel="item.link && isExternalLink(item.link) ? 'noopener noreferrer' : undefined"
          class="carousel-slide"
          @click="handleSlideClick($event, item)"
        >
        <video
          v-if="item.mediaType === 'video' && item.video"
          class="carousel-img"
          :src="item.video"
          :poster="item.image || undefined"
          autoplay
          muted
          loop
          playsinline
          preload="metadata"
        />
        <img
          v-else
          class="carousel-img"
          :src="item.image || ''"
          :alt="item.title || item.subtitle || '轮播广告'"
          loading="lazy"
          draggable="false"
        >
        <template v-if="carouselShowText && shouldShowText(item)">
          <div class="carousel-mask" aria-hidden="true"></div>
          <div class="carousel-content">
            <span v-if="item.subtitle" class="carousel-subtitle">
              {{ item.subtitle }}
            </span>
            <h2 v-if="item.title" class="carousel-title">{{ item.title }}</h2>
            <p v-if="item.info" class="carousel-info">{{ item.info }}</p>
          </div>
        </template>
        </a>
      </n-carousel-item>
    </n-carousel>
  </div>
</template>

<style scoped lang="less">
.mobile-carousel-card {
  position: relative;
  overflow: hidden;
  border-radius: 8px;
  background-color: var(--bomaos-background-color);
}

.mobile-carousel {
  height: 170px;
}

.mobile-carousel--card .carousel-slide {
  border-radius: 12px;
  box-shadow: 0 10px 24px -16px rgba(15, 23, 42, 0.5);
}

.carousel-slide {
  position: relative;
  display: block;
  box-sizing: border-box;
  width: 100%;
  height: 100%;
  overflow: hidden;
  border-radius: 6px;
  background-color: var(--bomaos-color-3);
  cursor: pointer;
}

.carousel-img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
  user-select: none;
  -webkit-user-drag: none;
}

.carousel-mask {
  position: absolute;
  inset: 0;
  pointer-events: none;
  background: linear-gradient(
    180deg,
    rgba(0, 0, 0, 0) 42%,
    rgba(0, 0, 0, 0.62) 100%
  );
}

.carousel-content {
  position: absolute;
  right: 0;
  bottom: 0;
  left: 0;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 4px;
  box-sizing: border-box;
  padding: 0 16px 26px;
  color: #fff;
  pointer-events: none;
}

.carousel-subtitle {
  display: inline-block;
  max-width: 100%;
  padding: 1px 7px;
  overflow: hidden;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.18);
  color: rgba(255, 255, 255, 0.94);
  font-size: 11px;
  line-height: 1.6;
  text-overflow: ellipsis;
  white-space: nowrap;
  backdrop-filter: blur(4px);
}

.carousel-title {
  max-width: 100%;
  margin: 0;
  overflow: hidden;
  color: #fff;
  font-size: 18px;
  font-weight: 600;
  line-height: 1.35;
  text-overflow: ellipsis;
  text-shadow: 0 1px 6px rgba(0, 0, 0, 0.35);
  white-space: nowrap;
}

.carousel-info {
  display: -webkit-box;
  max-width: 100%;
  margin: 0;
  overflow: hidden;
  color: rgba(255, 255, 255, 0.86);
  font-size: 12px;
  line-height: 1.5;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 1;
}
</style>
