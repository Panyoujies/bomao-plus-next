<script setup lang="ts">
import { formatAmount } from '~/utils/common-util';
import { useMemberStore } from '~/store/useMemberStore';
import { useFeatureSettings } from '~/composables/useFeatureSettings';

const memberStore = useMemberStore();
const { info } = storeToRefs(memberStore);
const { features } = useFeatureSettings();
const isAgent = computed(
  () => features.value.member && info.value?.isAgent === 1
);
const spreadEnabled = computed(() => features.value.inviteRebate);
</script>

<template>
    <div class="mine-header">
      <div class="profile-card">
        <nuxt-link to="/user/profile" class="profile-card__top">
          <div class="avatar-wrap">
            <van-image
                round
                width="60px"
                height="60px"
                fit="cover"
                :src="info?.avatar || '/assets/images/avatar.svg'"
                :icon-size="20"
            />
          </div>
          <div class="profile-card__info">
            <div class="profile-card__name-row">
              <span class="profile-card__name">{{ info?.nickName || "未设置昵称" }}</span>
              <span v-if="isAgent" class="profile-card__badge profile-card__badge--vip">
                {{ info?.packageName || "VIP" }}
              </span>
            </div>
            <div class="profile-card__email">
              <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor"
                   stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <rect x="3" y="5" width="18" height="14" rx="2.5"/>
                <path d="m4 7 8 6 8-6"/>
              </svg>
              <span>{{ info?.email || "未绑定邮箱" }}</span>
            </div>
          </div>
          <van-icon name="arrow" color="white" size="18" class="profile-card__arrow"/>
        </nuxt-link>

        <div class="profile-card__stats">
          <div class="stat-item">
            <div class="stat-value">{{ formatAmount(info?.balance) }}</div>
            <div class="stat-label">砖石余额</div>
          </div>
          <div class="stat-item">
            <div class="stat-value">{{ info?.totalOrdersCount ?? 0 }}</div>
            <div class="stat-label">订单数量</div>
          </div>
          <div v-if="spreadEnabled" class="stat-item">
            <div class="stat-value">{{ formatAmount(info?.rebateAmount) }}</div>
            <div class="stat-label">返利砖石</div>
          </div>
        </div>
      </div>
    </div>
</template>

<style scoped lang="less">
.mine-header {
  position: relative;
  box-sizing: border-box;
  min-height: 100%;
  overflow: hidden;
  padding: 70px 15px 15px;
  background: linear-gradient(135deg, var(--bg-gradient-from) 0%, var(--bg-gradient-to) 100%);
  border-radius: 0 0 15px 15px;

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
    width: 156px;
    height: 156px;
    background: rgba(255, 255, 255, 0.1);
  }

  &::after {
    right: 52px;
    bottom: -66px;
    width: 112px;
    height: 112px;
    background: rgba(255, 255, 255, 0.06);
  }
}

.profile-card {
  position: relative;
  z-index: 1;
  padding: 18px 16px 14px;
  border: 1px solid rgba(255, 255, 255, 0.22);
  border-radius: 18px;
  background: rgba(255, 255, 255, 0.1);
  -webkit-backdrop-filter: blur(14px) saturate(160%);
  backdrop-filter: blur(5px) saturate(120%);
}

.profile-card__top {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: center;
  gap: 13px;
  color: inherit;
  text-decoration: none;
}

.avatar-wrap {
  flex-shrink: 0;
  width: 60px;
  height: 60px;

  :deep(.van-image) {
    display: block;
    overflow: hidden;
    border: 2px solid rgba(255, 255, 255, 0.88);
    border-radius: 50%;
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.16);
  }
}

.profile-card__info {
  flex: 1;
  min-width: 0;
}

.profile-card__name-row {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.profile-card__name {
  min-width: 0;
  overflow: hidden;
  color: #fff;
  font-size: 19px;
  font-weight: 700;
  line-height: 1.3;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.profile-card__badge {
  flex-shrink: 0;
  max-width: 78px;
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
}

.profile-card__badge--vip {
  border-color: rgba(255, 224, 150, 0.75);
  background: linear-gradient(135deg, #ffd666, #ffb020);
  color: #5b3a00;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.12);
}

.profile-card__email {
  display: flex;
  align-items: center;
  gap: 5px;
  min-width: 0;
  margin-top: 7px;
  color: rgba(255, 255, 255, 0.86);
  font-size: 12px;

  svg {
    flex-shrink: 0;
  }

  span {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}

.profile-card__meta {
  margin-top: 4px;
  color: rgba(255, 255, 255, 0.78);
  font-size: 11px;
  line-height: 1.4;
}

.profile-card__arrow {
  flex-shrink: 0;
  opacity: 0.78;
}

.profile-card__stats {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: stretch;
  margin-top: 16px;
  padding: 11px 6px;
  border: 1px solid rgba(255, 255, 255, 0.16);
  border-radius: 14px;
  background: rgba(255, 255, 255, 0.13);
  backdrop-filter: blur(6px);
}

.stat-item {
  position: relative;
  flex: 1;
  min-width: 0;
  padding: 0 6px;
  text-align: center;

  & + .stat-item::before {
    content: "";
    position: absolute;
    top: 50%;
    left: 0;
    width: 1px;
    height: 24px;
    background: rgba(255, 255, 255, 0.22);
    transform: translateY(-50%);
  }
}

.stat-value {
  overflow: hidden;
  color: #fff;
  font-size: 17px;
  font-variant-numeric: tabular-nums;
  font-weight: 700;
  line-height: 1.25;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.stat-label {
  margin-top: 4px;
  color: rgba(255, 255, 255, 0.8);
  font-size: 11px;
  line-height: 1.3;
}
</style>
