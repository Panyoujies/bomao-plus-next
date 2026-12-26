<script setup lang="ts">
import { useMemberStore } from '~/store/useMemberStore';

const { info } = storeToRefs(useMemberStore());
const dayjs = useDayjs();

const isVip = computed(() => Number(info.value?.isAgent) === 1);

const avatarUrl = computed(
  () => info.value?.avatar || '/assets/images/avatar.svg'
);

const expireTimestamp = computed(() => {
  const raw = info.value?.agentExpireDate;
  if (!raw) {
    return 0;
  }
  const parsed = dayjs(raw);
  return parsed.isValid() ? parsed.valueOf() : 0;
});

const expireDateText = computed(() => {
  if (!expireTimestamp.value) {
    return '';
  }
  return dayjs(expireTimestamp.value).format('YYYY-MM-DD');
});

const remainingMs = computed(() =>
  Math.max(0, expireTimestamp.value - Date.now())
);

const countdownFinished = ref(false);
watch(expireTimestamp, () => {
  countdownFinished.value = false;
});

const isExpired = computed(
  () =>
    isVip.value &&
    expireTimestamp.value > 0 &&
    (countdownFinished.value || remainingMs.value <= 0)
);

const statusLabel = computed(() => {
  if (!isVip.value) {
    return '未开通';
  }
  return isExpired.value ? '已到期' : '已开通';
});

const packageTitle = computed(() => {
  if (!isVip.value) {
    return '尚未开通会员';
  }
  return info.value?.packageName || '尊贵会员';
});

const scrollToPackages = () => {
  if (!import.meta.client) {
    return;
  }
  document.querySelector('.member-purchase-card')?.scrollIntoView({
    behavior: 'smooth',
    block: 'start'
  });
};
</script>

<template>
  <section class="member-hero" :class="{ 'is-inactive': !isVip, 'is-expired': isExpired }">
    <svg class="member-hero__watermark" viewBox="0 0 120 120" fill="none" aria-hidden="true">
      <path d="M18 42 42 64 60 22l18 42 24-22-10 50H28L18 42Z" fill="currentColor"/>
      <path d="M32 102h56" stroke="currentColor" stroke-width="8" stroke-linecap="round"/>
    </svg>

    <div class="member-hero__top">
      <span class="member-hero__eyebrow">
        <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor"
             stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M4 8.5 8.5 12 12 5l3.5 7L20 8.5l-1.6 9.2H5.6L4 8.5Z"/>
        </svg>
        VIP MEMBER
      </span>
      <span class="member-hero__status">{{ statusLabel }}</span>
    </div>

    <div class="member-hero__main">
      <div class="member-hero__avatar">
        <n-avatar round :size="56" :src="avatarUrl" />
      </div>
      <div class="member-hero__info">
        <div class="member-hero__name">{{ packageTitle }}</div>
        <div class="member-hero__sub">
          <template v-if="isVip">
            <span class="member-hero__tag">VIP会员</span>
            <span v-if="expireDateText" class="member-hero__expire">
              有效期至 {{ expireDateText }}
            </span>
          </template>
          <span v-else>尊贵的 VIP 专属权益等您解锁</span>
        </div>
      </div>
    </div>

    <template v-if="isVip">
      <div class="member-hero__footer">
        <span class="member-hero__footer-label">
          <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor"
               stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <circle cx="12" cy="12" r="9"/>
            <path d="M12 7.5V12l3 1.8"/>
          </svg>
          剩余时间
        </span>
        <van-count-down
            v-if="remainingMs > 0 && !isExpired"
            :time="remainingMs"
            format="DD 天 HH 时"
            class="member-hero__countdown"
            @finish="countdownFinished = true"
        />
        <span v-else class="member-hero__countdown member-hero__countdown--expired">
          已到期
        </span>
      </div>
    </template>
    <button
        v-else
        type="button"
        class="member-hero__footer member-hero__footer--cta"
        @click="scrollToPackages"
    >
      <span class="member-hero__footer-label">
        <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor"
             stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="m12 3 1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3Z"/>
        </svg>
        开通会员，解锁专属权益
      </span>
      <span class="member-hero__cta">
        立即开通
        <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor"
             stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="m9 6 6 6-6 6"/>
        </svg>
      </span>
    </button>
  </section>
</template>

<style scoped lang="less">
.member-hero {
  position: relative;
  overflow: hidden;
  box-sizing: border-box;
  padding: 16px;
  border-radius: 20px;
  background: linear-gradient(135deg, var(--bg-gradient-from) 0%, var(--bg-gradient-to) 100%);
  box-shadow: 0 12px 28px -16px color-mix(in srgb, var(--bg-gradient-from) 75%, transparent);
  color: #fff;

  &::before,
  &::after {
    content: "";
    position: absolute;
    border-radius: 50%;
    pointer-events: none;
  }

  &::before {
    top: -74px;
    right: -48px;
    width: 176px;
    height: 176px;
    background: rgba(255, 255, 255, 0.09);
  }

  &::after {
    left: -46px;
    bottom: -82px;
    width: 156px;
    height: 156px;
    background: rgba(255, 255, 255, 0.06);
  }

  &.is-inactive {
    background: linear-gradient(
      135deg,
      color-mix(in srgb, var(--bg-gradient-from) 82%, #1f2230) 0%,
      color-mix(in srgb, var(--bg-gradient-to) 64%, #3b4054) 100%
    );
  }
}

.member-hero__watermark {
  position: absolute;
  right: -12px;
  bottom: -26px;
  width: 132px;
  height: 132px;
  color: #fff;
  opacity: 0.12;
  pointer-events: none;
  transform: rotate(-8deg);
}

.member-hero__top {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.member-hero__eyebrow {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 10px;
  border: 1px solid rgba(255, 255, 255, 0.18);
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.14);
  color: rgba(255, 255, 255, 0.94);
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.8px;
  line-height: 1.4;
  backdrop-filter: blur(4px);

  svg {
    flex-shrink: 0;
  }
}

.member-hero__status {
  padding: 4px 10px;
  border-radius: 999px;
  background: rgba(0, 0, 0, 0.16);
  color: rgba(255, 255, 255, 0.92);
  font-size: 12px;
  font-weight: 500;
  line-height: 1.4;
}

.member-hero__main {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: center;
  gap: 12px;
  margin-top: 16px;
}

.member-hero__avatar {
  display: flex;
  flex-shrink: 0;
  padding: 2px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.28);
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

.member-hero__info {
  flex: 1;
  min-width: 0;
}

.member-hero__name {
  overflow: hidden;
  color: #fff;
  font-size: 19px;
  font-weight: 700;
  line-height: 1.35;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.member-hero__sub {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  margin-top: 6px;
  color: rgba(255, 255, 255, 0.82);
  font-size: 12px;
  line-height: 1.5;
}

.member-hero__tag {
  padding: 2px 7px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.2);
  color: #fff;
  font-size: 11px;
  font-weight: 600;
  line-height: 1.5;
}

.member-hero__footer {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  box-sizing: border-box;
  width: 100%;
  margin-top: 16px;
  padding: 10px 12px;
  border: 1px solid rgba(255, 255, 255, 0.16);
  border-radius: 12px;
  background: rgba(255, 255, 255, 0.14);
  color: #fff;
  font-family: inherit;
  font-size: 12px;
  line-height: 1.4;
  backdrop-filter: blur(4px);
}

.member-hero__footer--cta {
  cursor: pointer;
  transition: background-color 0.18s ease, transform 0.15s ease;
  -webkit-tap-highlight-color: transparent;

  &:active {
    background: rgba(255, 255, 255, 0.2);
    transform: scale(0.99);
  }
}

.member-hero__footer-label {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: rgba(255, 255, 255, 0.9);
  font-size: 12px;
  font-weight: 500;

  svg {
    flex-shrink: 0;
  }
}

.member-hero__countdown {
  color: #fff;
  font-size: 15px;
  font-variant-numeric: tabular-nums;
  font-weight: 700;
  line-height: 1.3;

  :deep(.van-count-down) {
    color: #fff;
    font-size: 15px;
    font-variant-numeric: tabular-nums;
    font-weight: 700;
    line-height: 1.3;
  }
}

.member-hero__countdown--expired {
  font-size: 13px;
  font-weight: 600;
}

.member-hero__cta {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  flex-shrink: 0;
  padding: 5px 10px;
  border-radius: 999px;
  background: #fff;
  color: var(--bg-gradient-from);
  font-size: 12px;
  font-weight: 600;
  line-height: 1.4;
  box-shadow: 0 4px 10px rgba(0, 0, 0, 0.1);
}
</style>
