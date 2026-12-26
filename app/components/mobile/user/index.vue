<script setup lang="ts">
import {formatAmount} from "~/utils/common-util";
import {useMemberStore} from "~/store/useMemberStore";
import {useFeatureSettings} from "~/composables/useFeatureSettings";
import {useMemberMessages} from "~/composables/useMemberMessages";

const memberStore = useMemberStore();
const token = useCookie('token');
if (token.value) {
  await memberStore.fetchMemberInfo();
}

const { info } = storeToRefs(useMemberStore());
const { unreadCount, refreshUnreadCount } = useMemberMessages();
const { features } = useFeatureSettings();

onMounted(() => {
  if (token.value) {
    refreshUnreadCount();
  }
});
</script>

<template>
  <div class="user-center">
    <div class="user-menu-area">
      <van-cell-group inset class="user-menu">
        <van-cell title="我的订单" is-link to="/user/orders" center>
          <template #icon>
            <span class="menu-icon menu-icon--blue">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
                   stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M6 3h12a1 1 0 0 1 1 1v17l-3-2-2 2-2-2-2 2-2-2-3 2V4a1 1 0 0 1 1-1Z"/>
                <path d="M9 8h6M9 12h4"/>
              </svg>
            </span>
          </template>
        </van-cell>
        <van-cell title="我的消息" is-link to="/user/messages" center>
          <template #icon>
            <span class="menu-icon menu-icon--amber">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
                   stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9Z"/>
                <path d="M10 21h4"/>
              </svg>
            </span>
          </template>
          <template #value>
            <span v-if="unreadCount > 0" class="menu-badge">{{ unreadCount > 99 ? '99+' : unreadCount }}</span>
          </template>
        </van-cell>
        <van-cell title="我的钱包" is-link to="/user/wallet" center>
          <template #icon>
            <span class="menu-icon menu-icon--teal">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
                   stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M3 7a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v1H5a2 2 0 0 0-2 2"/>
                <rect x="3" y="7" width="18" height="12" rx="2.5"/>
                <path d="M16 13h2"/>
              </svg>
            </span>
          </template>
          <template #value>
            <span class="menu-value">{{ formatAmount(info?.balance) }} 金额</span>
          </template>
        </van-cell>
        <van-cell title="我的优惠券" is-link to="/user/coupons" center>
          <template #icon>
            <span class="menu-icon menu-icon--red">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
                   stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M3 8.5A2.5 2.5 0 0 1 5.5 6h13A2.5 2.5 0 0 1 21 8.5V10a2 2 0 0 0 0 4v1.5a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 15.5V14a2 2 0 0 0 0-4V8.5Z"/>
                <path d="M13 7.5 10.5 16.5" stroke-dasharray="2.2 2.4"/>
              </svg>
            </span>
          </template>
        </van-cell>
      </van-cell-group>

      <van-cell-group inset class="user-menu user-menu--second">
        <van-cell v-if="features.member" title="我的会员" is-link to="/user/join-agent" center>
          <template #icon>
            <span class="menu-icon menu-icon--violet">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
                   stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="m3 7 4.5 4L12 5l4.5 6L21 7l-2 11H5L3 7Z"/>
                <path d="M5 18h14"/>
              </svg>
            </span>
          </template>
        </van-cell>
        <van-cell v-if="features.inviteRebate" title="邀请返利" is-link to="/user/spread" center>
          <template #icon>
            <span class="menu-icon menu-icon--green">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
                   stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <circle cx="18" cy="5" r="2.5"/>
                <circle cx="6" cy="12" r="2.5"/>
                <circle cx="18" cy="19" r="2.5"/>
                <path d="m8.2 10.8 7.6-4.4M8.2 13.2l7.6 4.4"/>
              </svg>
            </span>
          </template>
        </van-cell>
        <van-cell v-if="features.reseller" title="分销中心" is-link to="/user/reseller" center>
          <template #icon>
            <span class="menu-icon menu-icon--cyan">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
                   stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M12 8v4.3M12 12.3H5.5V16M12 12.3h6.5V16"/>
                <path d="M9.5 3h5v5h-5zM16 16h5v5h-5zM3 16h5v5H3z"/>
              </svg>
            </span>
          </template>
          <template #value>
            <span class="menu-tag menu-tag--success">开店</span>
          </template>
        </van-cell>
        <van-cell v-if="features.apiIntegration" title="API对接" is-link to="/user/api" center>
          <template #icon>
            <span class="menu-icon menu-icon--indigo">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
                   stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M15 5 12 2 9 5M19 15l3-3-3-3M9 19l3 3 3-3M5 9l-3 3 3 3"/>
                <path d="M12 12h.01"/>
              </svg>
            </span>
          </template>
          <template #value>
            <span class="menu-tag">开放</span>
          </template>
        </van-cell>
        <van-cell title="个人资料" is-link to="/user/profile" center>
          <template #icon>
            <span class="menu-icon menu-icon--slate">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
                   stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <circle cx="12" cy="8" r="4"/>
                <path d="M4 21a8 8 0 0 1 16 0"/>
              </svg>
            </span>
          </template>
        </van-cell>
      </van-cell-group>
    </div>
  </div>
</template>

<style scoped lang="less">
.user-center {
  min-height: 100%;
  padding-bottom: 20px;
  background: var(--bomaos-back);
}

.user-menu-area {
  margin-top: 15px;
}

.user-menu {
  margin: 0 15px;
  overflow: hidden;
  border-radius: 16px;
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.04);
  background-color: var(--bomaos-background-color);

  :deep(.van-cell) {
    padding: 13px 14px;
    background-color: transparent;
    color: var(--bomaos-text-color);
  }

  :deep(.van-cell::after) {
    border-color: var(--bomaos-gray-4);
  }

  :deep(.van-cell__left-icon) {
    height: auto;
    margin-right: 10px;
  }

  :deep(.van-cell__title) {
    color: var(--bomaos-text-color);
    font-size: 15px;
    font-weight: 500;
  }

  :deep(.van-cell__value) {
    flex: none;
    margin-right: 4px;
  }

  :deep(.van-cell__right-icon) {
    color: var(--bomaos-text-color-3);
    font-size: 14px;
  }
}

.user-menu--second {
  margin-top: 12px;
}

.menu-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  margin-right: 10px;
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
  background-color: rgba(245, 185, 66, 0.14);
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
  background-color: rgba(148, 163, 184, 0.14);
}

.menu-value {
  color: var(--bomaos-text-color-3);
  font-size: 12px;
  font-weight: 500;
}

.menu-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 20px;
  height: 20px;
  padding: 0 6px;
  border-radius: 999px;
  background-color: var(--bomaos-color-primary);
  color: #fff;
  font-size: 11px;
  font-weight: 600;
  line-height: 1;
}

.menu-tag {
  display: inline-flex;
  align-items: center;
  padding: 1px 8px;
  border-radius: 999px;
  background: rgba(79, 157, 255, 0.12);
  color: #3b82f6;
  font-size: 11px;
  font-weight: 500;
  line-height: 1.5;

  &--success {
    background: rgba(34, 197, 94, 0.12);
    color: #16a34a;
  }
}
</style>
