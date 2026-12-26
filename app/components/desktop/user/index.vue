<script setup lang="ts">
import { useDialog } from 'naive-ui';

withDefaults(defineProps<{
  active?: boolean;
}>(), {
  active: true
});
import { useMemberStore } from '~/store/useMemberStore';
import { useFeatureSettings } from '~/composables/useFeatureSettings';
import { useMemberMessages } from '~/composables/useMemberMessages';
import { formatAmount } from '~/utils/common-util';

const memberStore = useMemberStore();
if (useCookie('token').value) {
  memberStore.fetchMemberInfo();
}
const { features } = useFeatureSettings();

const { info } = storeToRefs(useMemberStore());
const dialog = useDialog();
const { unreadCount, refreshUnreadCount } = useMemberMessages();

const isAgent = computed(
  () => features.value.member && Number(info.value?.isAgent) === 1
);

onMounted(() => {
  if (useCookie('token').value) {
    refreshUnreadCount();
  }
});

/**
 * 退出登录
 */
const onLogout = () => {
  dialog.warning({
    title: '警告',
    content: '您确定要退出登录吗？',
    positiveText: '确定',
    negativeText: '取消',
    style: { width: '350px' },
    blockScroll: false,
    transformOrigin: 'mouse',
    onPositiveClick: () => {
      logout(true);
    }
  });
};

const unreadText = computed(() => (unreadCount.value > 99 ? '99+' : String(unreadCount.value)));
</script>

<template>
  <div :class="{ 'container': active }">
    <div :class="{ 'user-center-wrap': active, 'user-center-layout': active }">
          <aside v-if="active" key="user-sidebar" class="user-sidebar sticky">
            <nuxt-link to="/user/profile" class="user-profile-card">
              <svg class="user-profile-card__watermark" viewBox="0 0 120 120" fill="none" aria-hidden="true">
                <circle cx="88" cy="28" r="18" stroke="currentColor" stroke-width="9"/>
                <circle cx="28" cy="64" r="18" stroke="currentColor" stroke-width="9"/>
                <circle cx="88" cy="98" r="18" stroke="currentColor" stroke-width="9"/>
                <path d="m43 55 27-20M43 73l27 20" stroke="currentColor" stroke-width="8" stroke-linecap="round"/>
              </svg>

              <div class="user-profile-card__top">
                <div class="user-avatar-wrap">
                  <n-avatar
                      round
                      :size="58"
                      object-fit="cover"
                      :src="info?.avatar || '/assets/images/avatar.svg'"
                      fallback-src="/assets/images/avatar.svg"
                  />
                </div>
                <div class="user-profile-card__info">
                  <div class="user-profile-card__name-row">
                    <span class="user-profile-card__name">{{ info?.nickName || '未设置昵称' }}</span>
                    <span
                        v-if="features.member"
                        class="user-profile-badge"
                        :class="{ 'is-vip': isAgent }"
                    >
                      {{ isAgent ? (info?.packageName || 'VIP会员') : '基础会员' }}
                    </span>
                  </div>
                  <div class="user-profile-card__email">
                    <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor"
                         stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                      <rect x="3" y="5" width="18" height="14" rx="2.5"/>
                      <path d="m4 7 8 6 8-6"/>
                    </svg>
                    <span>{{ info?.email || '未绑定邮箱' }}</span>
                  </div>
                  <div v-if="isAgent" class="user-profile-card__meta">
                    {{ info?.packageName || '尊贵会员' }}
                  </div>
                </div>
                <van-icon name="arrow" color="white" size="17" class="user-profile-card__arrow"/>
              </div>

              <div class="user-profile-card__stats">
                <div class="user-profile-stat">
                  <strong>{{ formatAmount(info?.balance) }}</strong>
                  <span>砖石余额</span>
                </div>
                <div class="user-profile-stat">
                  <strong>{{ info?.totalOrdersCount ?? 0 }}</strong>
                  <span>订单数量</span>
                </div>
                <div v-if="features.inviteRebate" class="user-profile-stat">
                  <strong>{{ formatAmount(info?.rebateAmount) }}</strong>
                  <span>返利砖石</span>
                </div>
              </div>
            </nuxt-link>

            <nav class="user-menu-card" aria-label="个人中心导航">
              <nuxt-link class="user-menu-item" to="/user/orders" active-class="active">
                <span class="user-menu-icon menu-icon--blue">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
                       stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <path d="M6 3h12a1 1 0 0 1 1 1v17l-3-2-2 2-2-2-2 2-2-2-3 2V4a1 1 0 0 1 1-1Z"/>
                    <path d="M9 8h6M9 12h4"/>
                  </svg>
                </span>
                <span class="user-menu-label">我的订单</span>
                <van-icon name="arrow" class="user-menu-arrow"/>
              </nuxt-link>

              <nuxt-link class="user-menu-item" to="/user/messages" active-class="active">
                <span class="user-menu-icon menu-icon--amber">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
                       stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9Z"/>
                    <path d="M10 21h4"/>
                  </svg>
                </span>
                <span class="user-menu-label">我的消息</span>
                <span v-if="unreadCount > 0" class="user-menu-badge">{{ unreadText }}</span>
                <van-icon name="arrow" class="user-menu-arrow"/>
              </nuxt-link>

              <nuxt-link class="user-menu-item" to="/user/wallet" active-class="active">
                <span class="user-menu-icon menu-icon--teal">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
                       stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <path d="M3 7a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v1H5a2 2 0 0 0-2 2"/>
                    <rect x="3" y="7" width="18" height="12" rx="2.5"/>
                    <path d="M16 13h2"/>
                  </svg>
                </span>
                <span class="user-menu-label">我的钱包</span>
                <span class="user-menu-value">{{ formatAmount(info?.balance) }} 砖石</span>
                <van-icon name="arrow" class="user-menu-arrow"/>
              </nuxt-link>

              <nuxt-link class="user-menu-item" to="/user/coupons" active-class="active">
                <span class="user-menu-icon menu-icon--red">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
                       stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <path d="M3 8.5A2.5 2.5 0 0 1 5.5 6h13A2.5 2.5 0 0 1 21 8.5V10a2 2 0 0 0 0 4v1.5a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 15.5V14a2 2 0 0 0 0-4V8.5Z"/>
                    <path d="M13 7.5 10.5 16.5" stroke-dasharray="2.2 2.4"/>
                  </svg>
                </span>
                <span class="user-menu-label">我的优惠券</span>
                <van-icon name="arrow" class="user-menu-arrow"/>
              </nuxt-link>
            </nav>

            <nav class="user-menu-card" aria-label="更多功能">
              <nuxt-link v-if="features.member" class="user-menu-item" to="/user/join-agent" active-class="active">
                <span class="user-menu-icon menu-icon--violet">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
                       stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <path d="m3 7 4.5 4L12 5l4.5 6L21 7l-2 11H5L3 7Z"/>
                    <path d="M5 18h14"/>
                  </svg>
                </span>
                <span class="user-menu-label">我的会员</span>
                <van-icon name="arrow" class="user-menu-arrow"/>
              </nuxt-link>

              <nuxt-link v-if="features.inviteRebate" class="user-menu-item" to="/user/spread" active-class="active">
                <span class="user-menu-icon menu-icon--green">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
                       stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <circle cx="18" cy="5" r="2.5"/>
                    <circle cx="6" cy="12" r="2.5"/>
                    <circle cx="18" cy="19" r="2.5"/>
                    <path d="m8.2 10.8 7.6-4.4M8.2 13.2l7.6 4.4"/>
                  </svg>
                </span>
                <span class="user-menu-label">邀请返利</span>
                <span class="user-menu-tag is-warning">赚钱</span>
                <van-icon name="arrow" class="user-menu-arrow"/>
              </nuxt-link>

              <nuxt-link v-if="features.reseller" class="user-menu-item" to="/user/reseller" active-class="active">
                <span class="user-menu-icon menu-icon--cyan">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
                       stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <path d="M12 8v4.3M12 12.3H5.5V16M12 12.3h6.5V16"/>
                    <path d="M9.5 3h5v5h-5zM16 16h5v5h-5zM3 16h5v5H3z"/>
                  </svg>
                </span>
                <span class="user-menu-label">分销中心</span>
                <span class="user-menu-tag is-success">开店</span>
                <van-icon name="arrow" class="user-menu-arrow"/>
              </nuxt-link>

              <nuxt-link v-if="features.apiIntegration" class="user-menu-item" to="/user/api" active-class="active">
                <span class="user-menu-icon menu-icon--indigo">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
                       stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <path d="M15 5 12 2 9 5M19 15l3-3-3-3M9 19l3 3 3-3M5 9l-3 3 3 3"/>
                    <path d="M12 12h.01"/>
                  </svg>
                </span>
                <span class="user-menu-label">API对接</span>
                <span class="user-menu-tag">开放</span>
                <van-icon name="arrow" class="user-menu-arrow"/>
              </nuxt-link>

              <nuxt-link class="user-menu-item" to="/user/profile" active-class="active">
                <span class="user-menu-icon menu-icon--slate">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
                       stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <circle cx="12" cy="8" r="4"/>
                    <path d="M4 21a8 8 0 0 1 16 0"/>
                  </svg>
                </span>
                <span class="user-menu-label">个人资料</span>
                <van-icon name="arrow" class="user-menu-arrow"/>
              </nuxt-link>
            </nav>

            <button type="button" class="user-logout-btn" @click="onLogout">
              <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor"
                   stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M10 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h4"/>
                <path d="M15 8l4 4-4 4M19 12H9"/>
              </svg>
              <span>退出登录</span>
            </button>
      </aside>
      <div key="user-content" :class="{ 'user-content-col': active }">
        <slot />
      </div>
    </div>
  </div>
</template>

<style scoped lang="less">
.user-center-wrap {
  margin: 15px 0;
  min-height: calc(100vh - 432px);
}

.user-center-layout {
  display: grid;
  grid-template-columns: minmax(0, 7fr) minmax(0, 17fr);
  gap: 15px;
  align-items: start;
}

.user-sidebar {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
}

.user-content-col {
  min-width: 0;
}

/* 个人信息渐变卡片 */
.user-profile-card {
  position: relative;
  display: block;
  overflow: hidden;
  box-sizing: border-box;
  padding: 16px 16px 13px;
  border-radius: 18px;
  background: linear-gradient(135deg, var(--bg-gradient-from) 0%, var(--bg-gradient-to) 100%);
  box-shadow: 0 12px 28px -16px color-mix(in srgb, var(--bg-gradient-from) 75%, transparent);
  color: #fff;
  text-decoration: none;
  transition: transform 0.18s ease, box-shadow 0.18s ease;

  &::before,
  &::after {
    content: "";
    position: absolute;
    border-radius: 50%;
    pointer-events: none;
  }

  &::before {
    top: -64px;
    right: -44px;
    width: 158px;
    height: 158px;
    background: rgba(255, 255, 255, 0.1);
  }

  &::after {
    right: 56px;
    bottom: -66px;
    width: 114px;
    height: 114px;
    background: rgba(255, 255, 255, 0.06);
  }

  &:hover {
    box-shadow: 0 16px 34px -16px color-mix(in srgb, var(--bg-gradient-from) 82%, transparent);
    transform: translateY(-1px);
  }
}

.user-profile-card__watermark {
  position: absolute;
  right: -10px;
  bottom: -22px;
  width: 118px;
  height: 118px;
  color: #fff;
  opacity: 0.1;
  pointer-events: none;
}

.user-profile-card__top {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: center;
  gap: 12px;
}

.user-avatar-wrap {
  flex: none;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 62px;
  height: 62px;
  border: 2px solid rgba(255, 255, 255, 0.88);
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.16);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.14);

  :deep(.n-avatar) {
    display: block;
    background-color: rgba(255, 255, 255, 0.92);
  }

  :deep(.n-avatar img) {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
}

.user-profile-card__info {
  flex: 1;
  min-width: 0;
}

.user-profile-card__name-row {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.user-profile-card__name {
  min-width: 0;
  overflow: hidden;
  color: #fff;
  font-size: 18px;
  font-weight: 700;
  line-height: 1.3;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.user-profile-badge {
  flex: none;
  max-width: 88px;
  padding: 2px 7px;
  overflow: hidden;
  border: 1px solid rgba(255, 255, 255, 0.22);
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.16);
  color: #fff;
  font-size: 10px;
  font-weight: 600;
  line-height: 1.4;
  text-overflow: ellipsis;
  white-space: nowrap;

  &.is-vip {
    border-color: rgba(255, 224, 150, 0.75);
    background: linear-gradient(135deg, #ffd666, #ffb020);
    color: #5b3a00;
    box-shadow: 0 2px 6px rgba(0, 0, 0, 0.12);
  }
}

.user-profile-card__email {
  display: flex;
  align-items: center;
  gap: 5px;
  min-width: 0;
  margin-top: 6px;
  color: rgba(255, 255, 255, 0.86);
  font-size: 12px;

  svg {
    flex: none;
  }

  span {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}

.user-profile-card__meta {
  margin-top: 3px;
  color: rgba(255, 255, 255, 0.76);
  font-size: 11px;
  line-height: 1.4;
}

.user-profile-card__arrow {
  flex: none;
  opacity: 0.78;
}

.user-profile-card__stats {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: stretch;
  margin-top: 14px;
  padding: 10px 4px;
  border: 1px solid rgba(255, 255, 255, 0.16);
  border-radius: 13px;
  background: rgba(255, 255, 255, 0.13);
}

.user-profile-stat {
  position: relative;
  flex: 1;
  min-width: 0;
  padding: 0 5px;
  text-align: center;

  & + &::before {
    content: "";
    position: absolute;
    top: 50%;
    left: 0;
    width: 1px;
    height: 22px;
    background: rgba(255, 255, 255, 0.22);
    transform: translateY(-50%);
  }

  strong {
    display: block;
    overflow: hidden;
    color: #fff;
    font-size: 16px;
    font-variant-numeric: tabular-nums;
    font-weight: 700;
    line-height: 1.25;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  span {
    display: block;
    margin-top: 4px;
    color: rgba(255, 255, 255, 0.8);
    font-size: 10px;
    line-height: 1.3;
  }
}

/* 菜单卡片 */
.user-menu-card {
  box-sizing: border-box;
  padding: 7px;
  border: var(--bomaos-border-color);
  border-radius: 16px;
  background: var(--bomaos-background-color);
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.03);
}

.user-menu-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 9px 10px;
  border-radius: 11px;
  color: var(--bomaos-text-color);
  text-decoration: none;
  transition: background-color 0.18s ease, color 0.18s ease;

  & + & {
    margin-top: 2px;
  }

  &:hover {
    background: var(--bomaos-hover-color);
  }

  &.active {
    background: var(--bomaos-color-2);
    color: var(--bomaos-color-primary);

    .user-menu-label {
      font-weight: 600;
    }
  }
}

.user-menu-icon {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border-radius: 10px;

  svg {
    width: 17px;
    height: 17px;
  }
}

.menu-icon--blue {
  color: #4f9dff;
  background-color: rgba(79, 157, 255, 0.14);
}

.menu-icon--red {
  color: #ff5a5f;
  background-color: rgba(255, 90, 95, 0.14);
}

.menu-icon--amber {
  color: #f5b942;
  background-color: rgba(245, 185, 66, 0.16);
}

.menu-icon--teal {
  color: #2dd4bf;
  background-color: rgba(45, 212, 191, 0.14);
}

.menu-icon--violet {
  color: #a78bfa;
  background-color: rgba(167, 139, 250, 0.16);
}

.menu-icon--green {
  color: #4ade80;
  background-color: rgba(74, 222, 128, 0.14);
}

.menu-icon--cyan {
  color: #22b8cf;
  background-color: rgba(34, 184, 207, 0.14);
}

.menu-icon--indigo {
  color: #5c7cfa;
  background-color: rgba(92, 124, 250, 0.14);
}

.menu-icon--slate {
  color: #94a3b8;
  background-color: rgba(148, 163, 184, 0.16);
}

.user-menu-label {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  font-size: 14px;
  font-weight: 500;
  line-height: 1.4;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.user-menu-value {
  flex: none;
  color: var(--bomaos-text-color-3);
  font-size: 11px;
  font-weight: 400;
  font-variant-numeric: tabular-nums;
}

.user-menu-arrow {
  flex: none;
  color: var(--bomaos-gray-6);
  font-size: 13px;
}

.user-menu-item.active .user-menu-arrow {
  color: var(--bomaos-color-primary);
}

.user-menu-badge {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  min-width: 20px;
  height: 20px;
  padding: 0 6px;
  border-radius: 999px;
  background: var(--bomaos-color-primary);
  color: #fff;
  font-size: 11px;
  font-weight: 600;
  line-height: 1;
}

.user-menu-tag {
  flex: none;
  padding: 1px 7px;
  border-radius: 999px;
  background: rgba(79, 157, 255, 0.12);
  color: #3b82f6;
  font-size: 10px;
  font-weight: 500;
  line-height: 1.5;

  &.is-success {
    background: rgba(34, 197, 94, 0.12);
    color: #16a34a;
  }

  &.is-warning {
    background: rgba(245, 158, 11, 0.14);
    color: #d97706;
  }
}

.user-logout-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  width: 100%;
  height: 42px;
  border: var(--bomaos-border-color);
  border-radius: 14px;
  background: var(--bomaos-background-color);
  color: var(--bomaos-text-color-2);
  font-family: inherit;
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  transition: color 0.18s ease, border-color 0.18s ease, background-color 0.18s ease;
  -webkit-tap-highlight-color: transparent;

  &:hover {
    border-color: rgba(208, 48, 80, 0.3);
    background: rgba(208, 48, 80, 0.06);
    color: #d03050;
  }
}

/* 右侧子页面卡片统一为移动端风格的圆角与柔和阴影 */
.user-content-col {
  :deep(.n-card) {
    border: var(--bomaos-border-color) !important;
    border-radius: 16px;
    background-color: var(--bomaos-background-color);
    box-shadow: 0 2px 10px rgba(0, 0, 0, 0.03);
  }

  :deep(.n-card > .n-card__action),
  :deep(.n-card > .n-card__footer) {
    border-top: var(--bomaos-border-color);
  }

  /* 列表表格统一为柔和圆角与轻量分隔线 */
  :deep(.ant-table-wrapper) {
    overflow: hidden;
    border-radius: 12px;
  }

  :deep(.ant-table) {
    background: transparent;
    color: var(--bomaos-text-color);
  }

  :deep(.ant-table-container) {
    overflow: hidden;
    border: var(--bomaos-border-color);
    border-radius: 12px;
  }

  :deep(.ant-table-thead > tr > th) {
    padding: 10px 12px !important;
    border-color: color-mix(in srgb, var(--bomaos-text-color) 8%, transparent) !important;
    background: var(--bomaos-gray-1) !important;
    color: var(--bomaos-text-color);
    font-size: 12px;
    font-weight: 600;
  }

  :deep(.ant-table-tbody > tr:not(.ant-table-measure-row) > td) {
    padding: 10px 12px !important;
    border-color: color-mix(in srgb, var(--bomaos-text-color) 8%, transparent) !important;
    background: transparent;
    color: var(--bomaos-text-color);
    font-size: 13px;
  }

  :deep(.ant-table-tbody > tr:not(.ant-table-measure-row):hover > td) {
    background: var(--bomaos-hover-color) !important;
  }

  /* Ant Design 用于测量列宽的隐藏行，不能被上方单元格的 !important 内边距撑开 */
  :deep(.ant-table-tbody > tr.ant-table-measure-row > td) {
    height: 0 !important;
    padding: 0 !important;
    border: 0 !important;
    background: transparent !important;
    font-size: 0 !important;
    line-height: 0 !important;
  }

  :deep(.ant-table-placeholder > td) {
    border-bottom: 0 !important;
  }

  :deep(.ant-pagination) {
    margin: 12px 0 0;
  }
}
</style>
