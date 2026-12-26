<script setup lang="ts">
import type {StoreSetting} from "~/api/settings/store-setting/model";
import {useSettingStore} from "~/store/useSettingStore";

const settingStore = useSettingStore();
const setting = settingStore.setting as StoreSetting;
const route = useRoute();
const hasMobileHomeCarousel = useState<boolean>(
  'mobile-home-carousel-available',
  () => false
);
/* 首页有可用移动端轮播时将轮播图作为 header 背景，Logo 与搜索入口悬浮在其上方 */
const isHomeCarousel = computed(
  () =>
    route.path === '/' &&
    hasMobileHomeCarousel.value &&
    Number(settingStore.setting?.homeCarouselMode) !== 1
);
/* 个人中心顶部 header 与 mine-header 融合，顶部透明悬浮，随滚动渐变为常规 header */
const isUserOverlay = computed(
  () => route.path === '/user' || route.path === '/user/'
);
</script>

<template>
  <van-sticky :offset-top="0">
    <div
        class="bomaos-nav"
        :class="{
          'is-home-carousel': isHomeCarousel,
          'is-user-overlay': isUserOverlay
        }"
        safe-area-inset-top
    >
      <div v-if="isHomeCarousel" class="bomaos-nav__carousel" aria-hidden="true">
        <mobile-common-home-carousel />
        <div class="bomaos-nav__scrim"></div>
      </div>
      <div v-if="isUserOverlay" class="bomaos-nav__user-profile">
        <mobile-user-mine-header />
      </div>
      <div class="bomaos-nav__bar">
        <nuxt-link class="common-header--logo" to="/" style="letter-spacing: 0.2px; flex: 1 1 0%;">
          <img class="icon" width="35" height="35" :src="setting.websiteIcon || '/favicon.svg'" alt="">
          <span>{{ setting.websiteName }}</span>
        </nuxt-link>
        <nuxt-link to="/search" class="header-search-link" aria-label="搜索商品">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><g id="cscsearch"><path id="fill1" d="M15.8033 15.8033C12.8744 18.7322 8.12563 18.7322 5.1967 15.8033C2.26777 12.8744 2.26777 8.12563 5.1967 5.1967C8.12563 2.26777 12.8744 2.26777 15.8033 5.1967C18.7322 8.12563 18.7322 12.8744 15.8033 15.8033Z" fill="transparent" mask="url(#t-icon-search-overlap-fill1)"/><path id="stroke2" d="M15.8027 15.8037L21.106 21.107" stroke-linecap="square" stroke-width="2" stroke="currentColor" mask="url(#t-icon-search-overlap-stroke2)"/><path id="stroke1" d="M15.8033 15.8033C12.8744 18.7322 8.12563 18.7322 5.1967 15.8033C2.26777 12.8744 2.26777 8.12563 5.1967 5.1967C8.12563 2.26777 12.8744 2.26777 15.8033 5.1967C18.7322 8.12563 18.7322 12.8744 15.8033 15.8033Z" stroke-linecap="square" stroke-width="2" stroke="currentColor"/></g></svg>
          <span>搜索</span>
        </nuxt-link>
      </div>
    </div>
  </van-sticky>
</template>

<style scoped lang="less">
.bomaos-nav {
  padding: 0 15px;
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
  height: 55px;
  background-color: transparent;
  border-bottom: 0;

  .bomaos-nav__bar {
    position: relative;
    z-index: 1;
    display: flex;
    align-items: center;
    box-sizing: border-box;
    width: 100%;
    min-width: 0;
  }

  .bomaos-nav__carousel {
    position: absolute;
    top: 0;
    right: 0;
    left: 0;
    z-index: 0;
    height: var(--mobile-home-header-height, 200px);
    overflow: hidden;
    transform:
      translate3d(0, calc(var(--mobile-header-collapse, 0px) * -0.86), 0)
      scale(calc(1 + var(--mobile-header-progress, 0) * 0.08));
    transform-origin: center top;
    will-change: transform;

    :deep(.mobile-carousel-card) {
      width: 100%;
      height: 100%;
      border-radius: 0;
      background-color: #111;
    }

    :deep(.mobile-carousel) {
      height: 100%;
    }

    :deep(.carousel-slide) {
      border-radius: 0;
    }

    :deep(.carousel-mask) {
      opacity: calc(1 - var(--mobile-header-progress, 0) * 0.55);
    }

    :deep(.carousel-content) {
      opacity: calc(1 - var(--mobile-header-progress, 0) * 1.25);
      transform: translate3d(
        0,
        calc(var(--mobile-header-progress, 0) * 18px),
        0
      );
      will-change: opacity, transform;
    }

    :deep(.n-carousel__dots) {
      bottom: 10px;
      opacity: calc(1 - var(--mobile-header-progress, 0) * 1.7);
    }
  }

  .bomaos-nav__scrim {
    position: absolute;
    inset: 0;
    pointer-events: none;
    background: linear-gradient(
      180deg,
      rgba(0, 0, 0, 0.42) 0%,
      rgba(0, 0, 0, 0.14) 40%,
      rgba(0, 0, 0, 0) 72%
    );
    opacity: calc(1 - var(--mobile-header-progress, 0) * 0.4);
  }

  &.is-home-carousel,
  &.is-user-overlay {
    align-items: flex-start;
    padding: 0;
    overflow: hidden;

    .bomaos-nav__bar {
      flex: 0 0 auto;
      height: 55px;
      padding: 0 15px;
      background: color-mix(
        in srgb,
        var(--bomaos-background-color) calc(var(--mobile-header-progress, 0) * 100%),
        transparent
      );
      border-bottom: 1px solid
        color-mix(
          in srgb,
          var(--bomaos-text-color) calc(var(--mobile-header-progress, 0) * 9%),
          transparent
        );
      -webkit-backdrop-filter: blur(
        calc(var(--mobile-header-progress, 0) * 18px)
      );
      backdrop-filter: blur(calc(var(--mobile-header-progress, 0) * 18px));
    }

    .common-header--logo {
      color: color-mix(
        in srgb,
        var(--bomaos-text-color) calc(var(--mobile-header-progress, 0) * 100%),
        #fff
      );
      text-shadow: 0 1px 6px
        rgba(0, 0, 0, calc((1 - var(--mobile-header-progress, 0)) * 0.35));
    }

    .header-search-link,
    html.light & .header-search-link {
      background: color-mix(
        in srgb,
        var(--bomaos-color-3) calc(var(--mobile-header-progress, 0) * 100%),
        rgba(0, 0, 0, 0.32)
      );
      color: color-mix(
        in srgb,
        var(--bomaos-text-color-2) calc(var(--mobile-header-progress, 0) * 100%),
        #fff
      );

      &:active {
        background: color-mix(
          in srgb,
          var(--bomaos-color-3) calc(var(--mobile-header-progress, 0) * 100%),
          rgba(0, 0, 0, 0.45)
        );
        color: color-mix(
          in srgb,
          var(--bomaos-text-color) calc(var(--mobile-header-progress, 0) * 100%),
          #fff
        );
      }
    }
  }

  &.is-home-carousel {
    height: calc(
      var(--mobile-home-header-height, 200px) - var(--mobile-header-collapse, 0px)
    );
    border-radius:
      0
      0
      calc((1 - var(--mobile-header-progress, 0)) * 10px)
      calc((1 - var(--mobile-header-progress, 0)) * 15px);
  }

  &.is-user-overlay {
    height: calc(
      var(--mobile-user-header-height, 262px) - var(--mobile-header-collapse, 0px)
    );

    .bomaos-nav__user-profile {
      position: absolute;
      top: 0;
      right: 0;
      left: 0;
      z-index: 0;
      height: var(--mobile-user-header-height, 262px);
      overflow: hidden;
      transform: translate3d(
        0,
        calc(-1 * var(--mobile-header-collapse, 0px)),
        0
      );
      will-change: transform;

      :deep(.mine-header) {
        width: 100%;
        height: 100%;
      }
    }
  }

  .header-search-link {
    display: inline-flex;
    flex: 0 0 auto;
    align-items: center;
    gap: 6px;
    height: 35px;
    padding: 0 16px;
    border: none;
    border-radius: 999px;
    background: rgba(255, 255, 255, 0.08);
    color: var(--bomaos-text-color-2);
    font-size: 15px;
    font-weight: 500;
    line-height: 1;
    transition: background-color 0.2s ease, color 0.2s ease;

    svg {
      width: 17px;
      height: 17px;
    }

    &:active {
      background: rgba(255, 255, 255, 0.12);
      color: var(--bomaos-text-color);
    }

    html.light & {
      background: #f1f3f7;
      color: #98a2b3;

      &:active {
        background: #e9edf3;
        color: #6f7a8a;
      }
    }
  }

  .common-header--logo {
    height: 100%;
    font-size: 22px;
    font-weight: bold;
    color: var(--bomaos-gray-10);
    margin-right: 15px;
    display: flex;
    align-items: center;
    overflow: hidden;
    position: relative;

    span {
      margin-left: 10px;
    }

    span, img {
      vertical-align: middle;
    }
  }
}
/* 白天主题：logo 扫光与参考站点一致，使用白色高光 */
html.light .bomaos-nav .common-header--logo::before {
  background: rgba(255, 255, 255, 0.5);
}

.notice-swipe {
  height: 40px;
  line-height: 40px;
}
</style>