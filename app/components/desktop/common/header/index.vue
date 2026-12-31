<script setup lang="ts">
import {useMemberStore} from "~/store/useMemberStore";
import type {StoreSetting} from "~/api/settings/store-setting/model";
import {useSettingStore} from "~/store/useSettingStore";
import {useResellerSiteStore} from "~/store/useResellerSiteStore";
import {useMemberMessages} from "~/composables/useMemberMessages";

const token = useCookie("token");
const resellerSiteStore = useResellerSiteStore();
const isExternalLink = (url: string) => /^https?:\/\//i.test(url);
const setting = useSettingStore().setting as StoreSetting;
const { info } = storeToRefs(useMemberStore())
const { unreadCount } = useMemberMessages();

const isScrolled = ref(false)

const handleScroll = () => {
  // 判断页面滚动的位置
  if (window.scrollY > 100) {
    isScrolled.value = true
  } else {
    isScrolled.value = false
  }
}

onMounted(() => {
  // 监听滚动事件
  window.addEventListener('scroll', handleScroll)
})

onBeforeUnmount(() => {
  // 清除滚动事件监听
  window.removeEventListener('scroll', handleScroll)
})
</script>

<template>
  <header
      :class="{'transparent-header': isScrolled}"
      class="bomaos-header"
  >
    <div class="container main-header">
      <nuxt-link class="common-header--logo" to="/" prefetch style="letter-spacing: 0.2px; flex: 1 1 0%;">
        <img class="icon" width="35" height="35" :src="setting.websiteIcon || '/favicon.svg'"
             :alt="setting.websiteName ? '' : '网站 Logo'">
        <span>{{ setting.websiteName }}</span>
      </nuxt-link>
      <div class="common-header--nav">
        <div class="nav-item hot">
          <nuxt-link to="/" prefetch active-class="bomaos-this">全部商品</nuxt-link>
        </div>
        <n-divider vertical />
        <div class="nav-item">
          <nuxt-link to="/blog" active-class="bomaos-this">
            <span class="acss"></span>
            <div
                class="gradient-text"
                style="font-weight: bold;"
            >
              新闻资讯
            </div>
          </nuxt-link>
        </div>
        <template v-for="(link, index) in resellerSiteStore.navLinks" :key="'res-nav-' + index">
          <n-divider vertical />
          <div class="nav-item">
            <a v-if="isExternalLink(link.url)" :href="link.url" target="_blank" rel="noopener">{{ link.label }}</a>
            <nuxt-link v-else :to="link.url">{{ link.label }}</nuxt-link>
          </div>
        </template>
        <n-divider vertical />
        <div class="nav-item">
          <nuxt-link to="/user/orders" active-class="bomaos-this">我的订单</nuxt-link>
        </div>
      </div>
      <div class="common-header--avatar" style="flex: 1 1 0%;">
        <div v-if="!token && !info" class="login-button">
          <nuxt-link to="/login">登录</nuxt-link>
          <div class="login-button-line"></div>
          <nuxt-link :to="{ path: '/login', query: { mode: 'register' } }">注册</nuxt-link>
        </div>
        <template v-else>
          <nuxt-link
              to="/user/messages"
              class="header-message"
              aria-label="消息中心"
              title="消息中心"
          >
            <n-badge
                :value="unreadCount"
                :max="99"
                :show="unreadCount > 0"
                :offset="[-2, 3]"
            >
              <button class="header-message-button" type="button">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <path d="M6 9.5C6 6.46243 8.46243 4 11.5 4C14.5376 4 17 6.46243 17 9.5V13.2L19 16.5H4L6 13.2V9.5Z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>
                  <path d="M10 19C10.5 20.1 11 20.5 12 20.5C13 20.5 13.5 20.1 14 19" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>
                </svg>
              </button>
            </n-badge>
          </nuxt-link>
          <nuxt-link to="/user/orders" style="display: flex; align-items: center;">
            <button class="login-button login-button--user" type="button">
              <div class="login-button-inner">
                个人中心
              </div>
              <div class="login-button-line"></div>
              <n-avatar
                  round
                  :size="23"
                  object-fit="cover"
                  :src="info?.avatar || '/assets/images/avatar.svg'"
                  fallback-src="/assets/images/avatar.svg"
              />
            </button>
          </nuxt-link>
        </template>
      </div>
    </div>
  </header>
</template>

<style scoped lang="less">
.acss {
  position: absolute;
  top: -10px;
  right: -5px;
  transform: translate(-50%, -50%);
  width: 13px;
  height: 13px;
  background: no-repeat center url(https://mdn.alipayobjects.com/huamei_iwk9zp/afts/img/A*RMOpRLHgA9wAAAAAAAAAAAAADgCCAQ/original);
  background-size: cover;
  animation: rotate360 3s linear infinite;
  pointer-events: none;
}

@keyframes rotate360 {
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
}

.gradient-text {
  background: linear-gradient(
      90deg,
      var(--bomaos-color-primary),
      color-mix(in srgb, var(--bomaos-color-primary) 55%, #ff8fc8),
      var(--bomaos-color-primary)
  );
  -webkit-background-clip: text;
  background-clip: text;
  -webkit-text-fill-color: transparent;
  background-size: 200% 200%;
  font-weight: 600 !important;
}

.login-button {
  display: inline-flex;
  align-items: center;
  box-sizing: border-box;
  height: 36px;
  padding: 0 14px;
  border: 1px solid transparent;
  border-radius: 999px;
  background: var(--bomaos-color-2);
  color: var(--bomaos-color-primary-text);
  font-size: 14px;
  font-weight: 500;
  line-height: 1;
  overflow: hidden;
  cursor: pointer;
  transition: background-color 0.18s ease, border-color 0.18s ease, color 0.18s ease;

  a {
    color: inherit;
    text-decoration: none;
  }

  &:hover {
    border-color: var(--bomaos-color-primary-border);
    background: var(--bomaos-color-1);
  }

  .login-button-line {
    margin: 0 10px;
    width: 1px;
    height: 12px;
    background-color: color-mix(in srgb, var(--bomaos-color-primary) 32%, transparent);
  }

  &.login-button--user {
    gap: 8px;
    padding: 0 5px 0 14px;
    border-color: color-mix(in srgb, var(--bomaos-text-color) 12%, transparent);
    background: var(--bomaos-background-color);

    &:hover {
      border-color: var(--bomaos-color-primary-border);
      background: var(--bomaos-color-2);
    }

    .login-button-inner {
      font-size: 13px;
    }

    .login-button-line {
      display: none;
    }

    :deep(.n-avatar) {
      border: 2px solid var(--bomaos-color-1);
    }
  }
}

.header-message {
  display: flex;
  align-items: center;
  margin-right: 4px;
}

.header-message-button {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  padding: 0;
  color: var(--bomaos-text-color-2);
  cursor: pointer;
  background: var(--bomaos-background-color);
  border: var(--bomaos-pc-card-border, var(--bomaos-border-color));
  border-radius: 50%;
  transition: color 0.18s ease, border-color 0.18s ease, background-color 0.18s ease;

  &:hover {
    color: var(--bomaos-color-primary);
    border-color: var(--bomaos-color-primary-border);
    background: var(--bomaos-color-2);
  }
}

.bomaos-header {
  position: relative;
  background: color-mix(in srgb, var(--bomaos-background-color) 88%, transparent);
  border-bottom: 1px solid color-mix(in srgb, var(--bomaos-text-color) 7%, transparent);
  -webkit-backdrop-filter: blur(18px) saturate(160%);
  backdrop-filter: blur(18px) saturate(160%);
  transition: box-shadow 0.25s ease;

  &.transparent-header {
    box-shadow: 0 10px 30px -18px rgba(15, 23, 42, 0.26);
  }

  .main-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    min-height: 64px;
    padding: 10px 0;
    box-sizing: border-box;

    .common-header--logo {
      height: 100%;
      margin-right: 0;
      display: flex;
      align-items: center;
      overflow: hidden;
      color: var(--bomaos-color-dark);
      font-size: 20px;
      font-weight: 700;
      letter-spacing: 0.2px;

      .icon {
        border-radius: 10px;
        box-shadow: 0 4px 10px -4px rgba(15, 23, 42, 0.25);
      }

      span {
        margin-left: 10px;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      span, img {
        vertical-align: middle;
      }
    }

    .common-header--nav {
      display: flex;
      align-items: center;
      gap: 2px;

      :deep(.n-divider--vertical) {
        display: none;
      }

      .nav-item {
        position: relative;
        display: inline-flex;
        align-items: center;
        vertical-align: middle;

        // 去除旧版角标装饰，保持导航简洁统一
        &.hot::before,
        &.hot::after,
        &.new::before,
        &.new::after {
          display: none;
        }

        a {
          position: relative;
          display: inline-flex;
          align-items: center;
          height: 36px;
          padding: 0 14px;
          border-radius: 999px;
          color: var(--bomaos-text-color-2);
          font-size: 15px;
          font-weight: 500;
          line-height: 1;
          white-space: nowrap;
          cursor: pointer;
          transition: color 0.18s ease, background-color 0.18s ease;

          &::after {
            display: none;
          }

          &:hover,
          &.bomaos-this {
            color: var(--bomaos-color-primary);
            background: var(--bomaos-color-2);
          }
        }
      }
    }

    .common-header--avatar {
      display: flex;
      align-items: center;
      justify-content: flex-end;
      gap: 10px;

      > a {
        display: inline-flex;
        align-items: center;
      }

      .mobile-img-border {
        display: flex;
        align-items: center;
      }
    }
  }
}

html.van-theme-dark .bomaos-header {
  background: color-mix(in srgb, var(--bomaos-background-color) 86%, transparent);
}

@media (max-width: 1100px) {
  .bomaos-header .main-header {
    .common-header--nav .nav-item a {
      padding: 0 10px;
      font-size: 14px;
    }
  }

}
</style>
