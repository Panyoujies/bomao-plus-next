<script setup lang="ts">
const props = withDefaults(defineProps<{
  title: string;
  fallback?: string;
}>(), {
  fallback: '/'
});

const route = useRoute();
const router = useRouter();

const goBack = () => {
  const historyState =
    typeof window !== 'undefined'
      ? (window.history.state as { back?: string | null } | null)
      : null;
  const back = historyState?.back;
  if (
    typeof back === 'string' &&
    back.startsWith('/') &&
    back !== route.fullPath
  ) {
    router.back();
    return;
  }
  void navigateTo(props.fallback || '/');
};
</script>

<template>
  <div class="mobile-page-shell">
    <button type="button" class="mobile-page-shell__back" aria-label="返回" @click="goBack">
      <van-icon name="arrow-left"/>
      <span>返回</span>
    </button>
    <div class="mobile-page-shell__title">{{ title }}</div>
    <div class="mobile-page-shell__extra">
      <slot name="right">
        <nuxt-link to="/search" class="header-search-link" aria-label="搜索商品">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><g id="cscsearch"><path id="fill1" d="M15.8033 15.8033C12.8744 18.7322 8.12563 18.7322 5.1967 15.8033C2.26777 12.8744 2.26777 8.12563 5.1967 5.1967C8.12563 2.26777 12.8744 2.26777 15.8033 5.1967C18.7322 8.12563 18.7322 12.8744 15.8033 15.8033Z" fill="transparent" mask="url(#t-icon-search-overlap-fill1)"/><path id="stroke2" d="M15.8027 15.8037L21.106 21.107" stroke-linecap="square" stroke-width="2" stroke="currentColor" mask="url(#t-icon-search-overlap-stroke2)"/><path id="stroke1" d="M15.8033 15.8033C12.8744 18.7322 8.12563 18.7322 5.1967 15.8033C2.26777 12.8744 2.26777 8.12563 5.1967 5.1967C8.12563 2.26777 12.8744 2.26777 15.8033 5.1967C18.7322 8.12563 18.7322 12.8744 15.8033 15.8033Z" stroke-linecap="square" stroke-width="2" stroke="currentColor"/></g></svg>
          <span>搜索</span>
        </nuxt-link>
      </slot>
    </div>
  </div>
</template>

<style scoped lang="less">
.mobile-page-shell {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
  height: 55px;
  padding: 0 92px 0 76px;
  background-color: transparent;
}

.mobile-page-shell__back {
  position: absolute;
  top: 50%;
  left: 8px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 2px;
  height: 36px;
  padding: 0 8px;
  border: 0;
  border-radius: 18px;
  background: transparent;
  color: var(--bomaos-text-color);
  font-size: 15px;
  line-height: 1;
  cursor: pointer;
  transform: translateY(-50%);
  -webkit-tap-highlight-color: transparent;

  :deep(.van-icon) {
    font-size: 18px;
  }

  &:active {
    background-color: var(--bomaos-hover-color);
  }
}

.mobile-page-shell__title {
  max-width: 100%;
  overflow: hidden;
  color: var(--bomaos-text-color);
  font-size: 17px;
  font-weight: 600;
  line-height: 1.3;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.mobile-page-shell__extra {
  position: absolute;
  top: 50%;
  right: 8px;
  display: flex;
  align-items: center;
  transform: translateY(-50%);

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
}
</style>
